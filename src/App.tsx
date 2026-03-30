import React, { useEffect, useRef, useState } from 'react';
import { createChart, IChartApi, ISeriesApi, CandlestickData, Time, ColorType, CandlestickSeries } from 'lightweight-charts';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { Wand2, TrendingUp, TrendingDown, Clock, ShieldAlert, ShieldCheck, Zap, BrainCircuit, LogIn, LogOut, Search, Image as ImageIcon, ExternalLink, Loader2, Trash2, Moon, Sparkles, LayoutGrid, BarChart3, BookOpen, Cpu, History, Globe, BarChart, Mail, Circle, HelpCircle, Lock, CheckCircle2, ChevronRight } from 'lucide-react';
import { Candle, AnalysisResult, GeminiAnalysis, UserProfile, WatchlistItem, OracleScore } from './types';
import { auth, googleProvider, signInWithPopup, signOut, onAuthStateChanged, db, doc, setDoc, getDoc, collection, query, onSnapshot, deleteDoc, serverTimestamp, User, addDoc } from './firebase';
import { geminiService } from './services/geminiService';
import { Sorcerer } from './lib/sorcerer';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, AreaChart, Area, XAxis, YAxis, CartesianGrid } from 'recharts';

function Starfield() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let w = window.innerWidth;
    let h = window.innerHeight;
    const stars: { x: number; y: number; z: number; o: number; c: string }[] = [];
    const starCount = 8000;

    const initStars = () => {
      const colors = ['#fff', '#00D2FF', '#7000FF', '#FF4D00'];
      for (let i = 0; i < starCount; i++) {
        stars.push({
          x: Math.random() * w - w / 2,
          y: Math.random() * h - h / 2,
          z: Math.random() * w,
          o: Math.random() * 0.8 + 0.2,
          c: colors[Math.floor(Math.random() * colors.length)]
        });
      }
    };

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w;
      canvas.height = h;
    };

    let angle = 0;
    const animate = () => {
      ctx.clearRect(0, 0, w, h);
      const centerX = w / 2;
      const centerY = h / 2;
      angle += 0.002;

      for (let i = 0; i < starCount; i++) {
        const star = stars[i];
        star.z -= 5; // Increased Speed

        if (star.z <= 0) {
          star.z = w;
          star.x = Math.random() * w - w / 2;
          star.y = Math.random() * h - h / 2;
        }

        // Add rotation
        const rotatedX = star.x * Math.cos(angle) - star.y * Math.sin(angle);
        const rotatedY = star.x * Math.sin(angle) + star.y * Math.cos(angle);

        const x = (rotatedX / star.z) * w + centerX;
        const y = (rotatedY / star.z) * h + centerY;
        const size = Math.max(0, (1 - star.z / w) * 4);
        const opacity = Math.max(0, (1 - star.z / w) * star.o);

        ctx.fillStyle = star.c;
        ctx.globalAlpha = Math.min(1, opacity);
        ctx.beginPath();
        if (size > 0) {
          ctx.arc(x, y, size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      animationFrameId = requestAnimationFrame(animate);
    };

    window.addEventListener('resize', resize);
    resize();
    initStars();
    animate();

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-[-1] pointer-events-none opacity-40"
    />
  );
}

export default function App() {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<Candle[]>([]);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [timeframe, setTimeframe] = useState('1h');
  const [symbol, setSymbol] = useState('BTC/USDT');
  const [inputSymbol, setInputSymbol] = useState('BTC/USDT');
  const [activeTab, setActiveTab] = useState<'dashboard' | 'tools' | 'guide'>('dashboard');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [showPaywall, setShowPaywall] = useState(false);
  const [sorcererReasoning, setSorcererReasoning] = useState<string | null>(null);
  const [reasoningLoading, setReasoningLoading] = useState(false);
  const [backtestResult, setBacktestResult] = useState<{ pnl: number, trades: number, equity: { time: number, value: number }[] } | null>(null);
  const [backtesting, setBacktesting] = useState(false);
  const [geopoliticalPulse, setGeopoliticalPulse] = useState<{ title: string, impact: string }[]>([]);
  
  // Gemini State
  const [geminiQuery, setGeminiQuery] = useState('');
  const [geminiResult, setGeminiResult] = useState<GeminiAnalysis | null>(null);
  const [geminiLoading, setGeminiLoading] = useState(false);
  const [imageAnalysis, setImageAnalysis] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [subscribed, setSubscribed] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const [accountConfig, setAccountConfig] = useState({ balance: 10000, risk: 1 });

  const fetchData = async () => {
    const isFree = !profile || profile.subscriptionStatus === 'free';
    if (isFree && (symbol !== 'BTC/USDT' || timeframe !== '1h')) {
      setShowPaywall(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setSorcererReasoning(null);
    setGeopoliticalPulse([]);
    try {
      const [res, htfRes] = await Promise.all([
        fetch(`/api/ohlcv?symbol=${symbol}&timeframe=${timeframe}&limit=200`),
        fetch(`/api/ohlcv?symbol=${symbol}&timeframe=1d&limit=50`)
      ]);
      
      const history = await res.json();
      const htfHistory = htfRes.ok ? await htfRes.json() : [];
      
      if (!res.ok) {
        throw new Error(history.error || 'Failed to fetch data');
      }

      setData(history);
      
      if (seriesRef.current) {
        seriesRef.current.setData(history as unknown as CandlestickData<Time>[]);
      }

      // 1. FAST CORE ANALYSIS (Immediate)
      const coreResult = Sorcerer.analyzeCore(history, symbol, htfHistory, accountConfig);
      setAnalysis(coreResult);
      setLoading(false); // Show sidebar immediately
      
      // Update Chart Overlays
      if (seriesRef.current && coreResult.tradePlan) {
        const { entry, sl, tp1 } = coreResult.tradePlan;
        seriesRef.current.createPriceLine({
          price: entry,
          color: '#00d2ff',
          lineWidth: 2,
          lineStyle: 2,
          axisLabelVisible: true,
          title: 'ENTRY',
        });
        seriesRef.current.createPriceLine({
          price: sl,
          color: '#ef5350',
          lineWidth: 2,
          lineStyle: 2,
          axisLabelVisible: true,
          title: 'STOP LOSS',
        });
        seriesRef.current.createPriceLine({
          price: tp1,
          color: '#26a69a',
          lineWidth: 2,
          lineStyle: 2,
          axisLabelVisible: true,
          title: 'TARGET',
        });
      }

      // 4. LOGGING (Background)
      if (user) {
        // Sanitize oracles to remove undefined values
        const sanitizedOracles = { ...coreResult.oracles };
        if (sanitizedOracles.sentiment === undefined) sanitizedOracles.sentiment = null as any;
        if (sanitizedOracles.macroCorrelation === undefined) sanitizedOracles.macroCorrelation = null as any;

        addDoc(collection(db, 'analysis_logs'), {
          uid: user.uid,
          symbol,
          timeframe,
          timestamp: new Date().toISOString(),
          price: history[history.length - 1].close,
          action: coreResult.action,
          confidence: coreResult.confidence,
          score: coreResult.score,
          oracles: sanitizedOracles,
          stressTest: coreResult.stressTest || null,
          tradePlan: coreResult.tradePlan || null,
          data: history.slice(-50)
        }).catch(logErr => console.error("Failed to log analysis:", logErr));
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message);
      setLoading(false);
    }
  };

  const consultOracle = async () => {
    if (!analysis) return;
    const isFree = !profile || profile.subscriptionStatus === 'free';
    if (isFree) {
      setShowPaywall(true);
      return;
    }
    setReasoningLoading(true);
    try {
      const intel = await Sorcerer.fetchIntelligence(symbol, analysis);
      
      setAnalysis(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          oracles: {
            ...prev.oracles,
            sentiment: intel.sentiment,
            macroCorrelation: intel.macroCorrelation
          }
        };
      });
      setSorcererReasoning(intel.reasoning);
      
      // Also fetch pulse
      fetchPulse(symbol);
    } catch (err) {
      console.error("Intelligence failed:", err);
    } finally {
      setReasoningLoading(false);
    }
  };

  const handleLogin = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        displayName: user.displayName,
        email: user.email,
        photoURL: user.photoURL,
        createdAt: serverTimestamp(),
      }, { merge: true });
    } catch (error) {
      console.error("Login failed:", error);
    }
  };

  const handleGeminiSearch = async () => {
    if (!geminiQuery.trim()) return;
    const isFree = !profile || profile.subscriptionStatus === 'free';
    if (isFree) {
      setShowPaywall(true);
      return;
    }
    setGeminiLoading(true);
    try {
      const result = await geminiService.searchMarket(geminiQuery);
      setGeminiResult(result);
    } catch (error) {
      console.error("Gemini search failed:", error);
    } finally {
      setGeminiLoading(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const isFree = !profile || profile.subscriptionStatus === 'free';
    if (isFree) {
      setShowPaywall(true);
      return;
    }

    setUploadingImage(true);
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = reader.result as string;
      try {
        const result = await geminiService.analyzeImage(base64, "Analyze this chart. What patterns do you see? Be precise like Peter Brandt.");
        setImageAnalysis(result.text);
      } catch (error) {
        console.error("Image analysis failed:", error);
      } finally {
        setUploadingImage(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const fetchPulse = async (sym: string) => {
    try {
      const prompt = `Provide 3 short, punchy geopolitical or macro news items impacting ${sym} right now. Format as JSON array: [{ "title": "...", "impact": "..." }]`;
      const res = await geminiService.generateText(prompt);
      const pulse = JSON.parse(res.text.replace(/```json|```/g, ''));
      setGeopoliticalPulse(pulse);
    } catch (e) {
      console.error("Pulse failed:", e);
    }
  };

  const runBacktest = async () => {
    if (data.length < 50) return;
    setBacktesting(true);
    let balance = 10000;
    let trades = 0;
    const equity: { time: number, value: number }[] = [{ time: data[50].time as number, value: balance }];
    const fee = 0.0005; // 0.05% fee

    for (let i = 50; i < data.length - 1; i++) {
      const slice = data.slice(0, i);
      const res = Sorcerer.analyzeCore(slice, symbol);
      
      if (res.action !== 'HOLD' && res.tradePlan) {
        const { entry, sl, tp1, positionSize } = res.tradePlan;
        if (!positionSize) continue;

        let tradeClosed = false;
        let tradePnl = 0;

        // Look ahead for exit
        for (let j = i + 1; j < data.length; j++) {
          const candle = data[j];
          if (res.action === 'LONG') {
            if (candle.low <= sl) {
              tradePnl = (sl - entry) * positionSize;
              tradeClosed = true;
            } else if (candle.high >= tp1) {
              tradePnl = (tp1 - entry) * positionSize;
              tradeClosed = true;
            }
          } else {
            if (candle.high >= sl) {
              tradePnl = (entry - sl) * positionSize;
              tradeClosed = true;
            } else if (candle.low <= tp1) {
              tradePnl = (entry - tp1) * positionSize;
              tradeClosed = true;
            }
          }

          if (tradeClosed) {
            balance += tradePnl - (entry * positionSize * fee) - (data[j].close * positionSize * fee);
            trades++;
            equity.push({ time: candle.time as number, value: balance });
            i = j; // Skip candles covered by trade
            break;
          }
          
          // Max hold time (e.g., 24 candles)
          if (j - i > 24) {
            const exitPrice = candle.close;
            tradePnl = res.action === 'LONG' ? (exitPrice - entry) * positionSize : (entry - exitPrice) * positionSize;
            balance += tradePnl - (entry * positionSize * fee) - (exitPrice * positionSize * fee);
            trades++;
            equity.push({ time: candle.time as number, value: balance });
            i = j;
            break;
          }
        }
      }
    }
    setBacktestResult({ pnl: (balance - 10000) / 10000, trades, equity });
    setBacktesting(false);
  };
  const toggleWatchlist = async (symbol: string) => {
    if (!user) return;
    const itemRef = doc(db, 'users', user.uid, 'watchlist', symbol);
    const docSnap = await getDoc(itemRef);
    if (docSnap.exists()) {
      await deleteDoc(itemRef);
    } else {
      await setDoc(itemRef, {
        uid: user.uid,
        symbol,
        addedAt: serverTimestamp(),
      });
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setWatchlist([]);
      setSubscribed(false);
      return;
    }
    const q = query(collection(db, 'users', user.uid, 'watchlist'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items = snapshot.docs.map(doc => doc.data() as WatchlistItem);
      setWatchlist(items);
    });

    // Check subscription status
    const subDoc = doc(db, 'subscribers', user.email!);
    const unsubscribeSub = onSnapshot(subDoc, (docSnap) => {
      setSubscribed(docSnap.exists() && docSnap.data().active);
    });

    const profileDoc = doc(db, 'users', user.uid);
    const unsubscribeProfile = onSnapshot(profileDoc, (docSnap) => {
      if (docSnap.exists()) {
        setProfile(docSnap.data() as UserProfile);
      } else {
        const newProfile: UserProfile = {
          uid: user.uid,
          displayName: user.displayName || 'Sorcerer',
          email: user.email!,
          photoURL: user.photoURL || '',
          createdAt: new Date().toISOString(),
          subscriptionStatus: 'free',
          isSubscribedToNewsletter: false
        };
        setDoc(profileDoc, newProfile);
        setProfile(newProfile);
      }
    });

    return () => {
      unsubscribe();
      unsubscribeSub();
      unsubscribeProfile();
    };
  }, [user]);

  const subscribeNewsletter = async () => {
    if (!user || !user.email) return;
    setSubscribing(true);
    try {
      const subDoc = doc(db, 'subscribers', user.email);
      await setDoc(subDoc, {
        email: user.email,
        subscribedAt: new Date().toISOString(),
        active: !subscribed
      });
    } catch (err) {
      console.error('Subscription error:', err);
      setError('Failed to update subscription.');
    } finally {
      setSubscribing(false);
    }
  };

  useEffect(() => {
    if (!chartContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: 'rgba(255, 255, 255, 0.6)',
      },
      grid: {
        vertLines: { color: 'rgba(255, 255, 255, 0.05)' },
        horzLines: { color: 'rgba(255, 255, 255, 0.05)' },
      },
      width: chartContainerRef.current.clientWidth,
      height: 400, // Match the container height
    });

    const candlestickSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#00d2ff', // Nebula Blue
      downColor: '#ff0055', // Nebula Red
      borderVisible: false,
      wickUpColor: '#00d2ff',
      wickDownColor: '#ff0055',
    });

    chartRef.current = chart;
    seriesRef.current = candlestickSeries as any;

    fetchData();

    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.resize(
          chartContainerRef.current.clientWidth,
          chartContainerRef.current.clientHeight
        );
      }
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, []);

  useEffect(() => {
    if (chartRef.current) {
      fetchData();
    }
  }, [timeframe, symbol]);

  return (
    <div className="min-h-screen font-sans text-white selection:bg-nebula-blue/30">
      {showPaywall && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="glass-card max-w-md w-full p-8 rounded-3xl border border-white/20 shadow-2xl relative overflow-hidden"
          >
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-nebula-blue via-nebula-purple to-nebula-red" />
            
            <button 
              onClick={() => setShowPaywall(false)}
              className="absolute top-4 right-4 text-white/40 hover:text-white transition-colors"
            >
              <Trash2 size={20} />
            </button>

            <div className="flex flex-col items-center text-center space-y-6">
              <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center border border-white/10 text-nebula-blue">
                <Lock size={32} />
              </div>
              
              <div className="space-y-2">
                <h2 className="text-2xl font-bold uppercase tracking-tighter">Pro Access Required</h2>
                <p className="text-sm text-white/60">
                  The Sorcerer's advanced intelligence is reserved for the Guild's elite members.
                </p>
              </div>

              <div className="w-full space-y-3">
                <div className="flex items-center gap-3 p-3 bg-white/5 rounded-xl border border-white/5 text-xs">
                  <CheckCircle2 size={16} className="text-nebula-blue" />
                  <span>Unlimited Symbols & Timeframes</span>
                </div>
                <div className="flex items-center gap-3 p-3 bg-white/5 rounded-xl border border-white/5 text-xs">
                  <CheckCircle2 size={16} className="text-nebula-blue" />
                  <span>Full Sorcerer's Reasoning Analysis</span>
                </div>
                <div className="flex items-center gap-3 p-3 bg-white/5 rounded-xl border border-white/5 text-xs">
                  <CheckCircle2 size={16} className="text-nebula-blue" />
                  <span>Gemini Search & Image Chart Analysis</span>
                </div>
              </div>

              <button 
                onClick={async () => {
                  if (!user) return handleLogin();
                  try {
                    const response = await fetch('/api/create-checkout-session', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ userId: user.uid, userEmail: user.email })
                    });
                    const { url, error } = await response.json();
                    if (error) throw new Error(error);
                    if (url) window.location.href = url;
                  } catch (err: any) {
                    console.error("Stripe Checkout Error:", err);
                    setError("Failed to initiate checkout. Please try again.");
                  }
                }}
                className="w-full nebula-button-primary py-4 rounded-xl font-bold uppercase tracking-widest flex items-center justify-center gap-2"
              >
                <Zap size={18} />
                Upgrade to Pro - $29/mo
              </button>
              
              <p className="text-[10px] text-white/20 uppercase tracking-widest">
                Free tier limited to BTC/USDT on 1h timeframe
              </p>
            </div>
          </motion.div>
        </div>
      )}

      <Starfield />
      <div className="nebula-bg" />
      <div className="stars-overlay" />
      
      {/* Header */}
      <header className="max-w-7xl mx-auto p-4 md:p-6 flex flex-col md:flex-row justify-between items-center gap-4 border-b border-white/5 backdrop-blur-md sticky top-0 z-50">
        <div className="w-full md:w-auto flex justify-between items-center">
          <div className="flex items-center gap-3 md:gap-4 group cursor-pointer">
            <div className="w-10 h-10 md:w-12 md:h-12 bg-gradient-to-br from-nebula-blue/60 to-nebula-purple/60 rounded-full flex items-center justify-center shadow-[0_0_30px_rgba(0,210,255,0.4)] group-hover:shadow-[0_0_50px_rgba(0,210,255,0.6)] transition-all duration-500 border border-white/40 backdrop-blur-xl relative overflow-hidden">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.7)_0%,transparent_60%)]" />
              <Circle className="text-white fill-white/30 relative z-10" size={20} />
            </div>
            <div>
              <h1 className="text-lg md:text-xl font-bold tracking-tight nebula-text-glow">BTMAB ORACLE</h1>
              <p className="text-[8px] md:text-[10px] uppercase tracking-[0.2em] text-nebula-blue font-semibold">The Wicked Trading Sorcerer</p>
            </div>
          </div>

          <div className="md:hidden flex items-center gap-3">
            {user ? (
              <div className="flex items-center gap-3">
                <div className="relative">
                  <img src={user.photoURL || ''} alt="User" className="w-8 h-8 rounded-full border border-white/20" />
                  {profile?.subscriptionStatus === 'pro' && (
                    <div className="absolute -top-1 -right-1 w-3 h-3 bg-nebula-blue rounded-full border border-black flex items-center justify-center">
                      <Zap size={8} className="text-white" />
                    </div>
                  )}
                </div>
                <button onClick={() => signOut(auth)} className="text-white/40 hover:text-white">
                  <LogOut size={18} />
                </button>
              </div>
            ) : (
              <button onClick={handleLogin} className="bg-white text-black p-2 rounded-full shadow-xl">
                <LogIn size={18} />
              </button>
            )}
          </div>
        </div>
        
        <div className="w-full md:w-auto flex flex-col md:flex-row items-center gap-4 md:gap-6">
          <nav className="w-full md:w-auto flex items-center gap-1 bg-white/5 p-1 rounded-xl border border-white/10 backdrop-blur-xl">
            <button 
              onClick={() => setActiveTab('dashboard')}
              className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-[10px] md:text-xs font-bold transition-all flex items-center justify-center gap-2 ${activeTab === 'dashboard' ? 'nebula-button-primary' : 'text-white/40 hover:text-white'}`}
            >
              <LayoutGrid size={14} />
              Dashboard
            </button>
            <button 
              onClick={() => setActiveTab('tools')}
              className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-[10px] md:text-xs font-bold transition-all flex items-center justify-center gap-2 ${activeTab === 'tools' ? 'nebula-button-secondary' : 'text-white/40 hover:text-white'}`}
            >
              <Circle size={14} className="fill-white/10" />
              Tools
            </button>
            <button 
              onClick={() => setActiveTab('guide')}
              className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-[10px] md:text-xs font-bold transition-all flex items-center justify-center gap-2 ${activeTab === 'guide' ? 'nebula-button-primary' : 'text-white/40 hover:text-white'}`}
            >
              <HelpCircle size={14} />
              Guide
            </button>
          </nav>

          <div className="w-full md:w-auto flex gap-1 bg-white/5 p-1 rounded-full border border-white/10 overflow-x-auto no-scrollbar backdrop-blur-xl">
            {['15m', '1h', '4h', '1d', '3d', '1w', '1M'].map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`flex-1 md:flex-none px-3 md:px-4 py-1.5 rounded-full text-[10px] md:text-xs font-medium transition-all whitespace-nowrap ${
                  timeframe === tf ? 'bg-white text-black shadow-xl' : 'text-white/60 hover:text-white'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-4">
            {user ? (
              <div className="flex items-center gap-4">
                {profile?.subscriptionStatus === 'free' && (
                  <button 
                    onClick={() => setShowPaywall(true)}
                    className="text-[10px] uppercase tracking-widest font-bold text-nebula-blue border border-nebula-blue/30 px-3 py-1 rounded-full hover:bg-nebula-blue hover:text-white transition-all"
                  >
                    Upgrade
                  </button>
                )}
                <div className="relative">
                  <img src={user.photoURL || ''} alt="User" className="w-8 h-8 rounded-full border border-white/20 shadow-[0_0_15px_rgba(255,255,255,0.1)]" />
                  {profile?.subscriptionStatus === 'pro' && (
                    <div className="absolute -top-1 -right-1 w-4 h-4 bg-nebula-blue rounded-full border border-black flex items-center justify-center">
                      <Zap size={10} className="text-white" />
                    </div>
                  )}
                </div>
                <button onClick={() => signOut(auth)} className="text-white/40 hover:text-white transition-colors">
                  <LogOut size={20} />
                </button>
              </div>
            ) : (
              <button onClick={handleLogin} className="flex items-center gap-2 bg-white text-black px-6 py-2.5 rounded-full text-xs font-bold hover:nebula-button-primary hover:text-white transition-all shadow-xl">
                <LogIn size={16} />
                Connect
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 md:p-6 space-y-6 md:space-y-8">
        {activeTab === 'dashboard' ? (
          <div className="space-y-6 md:space-y-8">
            <div className="flex flex-col md:flex-row items-center gap-3 md:gap-4 bg-white/5 p-2 md:p-3 rounded-2xl border border-white/10 backdrop-blur-xl">
              <div className="w-full md:flex-1 flex items-center gap-2 bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 focus-within:border-nebula-blue transition-all backdrop-blur-md">
                <span className="text-[10px] uppercase tracking-widest text-white/40 font-bold">Symbol</span>
                <input 
                  type="text"
                  value={inputSymbol}
                  onChange={(e) => setInputSymbol(e.target.value.toUpperCase())}
                  placeholder="e.g. BTC/USDT"
                  className="bg-transparent text-sm font-bold focus:outline-none flex-1"
                  onKeyDown={(e) => e.key === 'Enter' && setSymbol(inputSymbol)}
                />
              </div>
              <button 
                onClick={() => setSymbol(inputSymbol)}
                className="w-full md:w-auto nebula-button-primary px-6 py-2.5 rounded-xl text-xs font-bold"
              >
                Load
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              {/* Main Column */}
              <div className="contents lg:col-span-2 lg:block lg:space-y-6">
                {/* Main Chart Section */}
                <div className="order-1">
                <AnimatePresence>
                {error && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="bg-nebula-red/20 border border-nebula-red/50 text-nebula-red px-4 py-3 rounded-xl text-xs font-bold flex items-center gap-3 backdrop-blur-md"
                  >
                    <ShieldAlert size={16} />
                    {error}
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.div 
                initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-card rounded-2xl overflow-hidden"
            >
              <div className="p-4 border-b border-white/5 flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-nebula-blue rounded-full animate-pulse shadow-[0_0_10px_#00d2ff]" />
                  <span className="text-xs font-mono text-white/60 uppercase tracking-wider">{symbol} Live Feed</span>
                </div>
                <button 
                  onClick={fetchData}
                  disabled={loading}
                  className="text-xs text-white/40 hover:text-nebula-blue transition-colors flex items-center gap-2"
                >
                  <Clock size={14} />
                  {loading ? 'Casting Spells...' : 'Refresh Oracle'}
                </button>
              </div>
              <div ref={chartContainerRef} className="w-full h-[450px] lg:h-[500px]" />
            </motion.div>
          </div>

          {/* Geopolitical Pulse */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="order-4 glass-card rounded-2xl p-6 border-l-4 border-nebula-blue"
            >
              <div className="flex items-center gap-3 mb-4">
                <Globe className="text-nebula-blue animate-pulse" size={20} />
                <h3 className="text-sm font-bold tracking-wider uppercase">Geopolitical Pulse</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {geopoliticalPulse.map((item, idx) => (
                  <div key={idx} className="space-y-1 group cursor-default bg-black/20 p-3 rounded-xl border border-white/5">
                    <p className="text-[11px] font-bold text-white/80 group-hover:text-nebula-blue transition-colors">{item.title}</p>
                    <p className="text-[10px] text-white/40 leading-relaxed italic">"{item.impact}"</p>
                  </div>
                ))}
                {geopoliticalPulse.length === 0 && (
                  <p className="text-[10px] text-white/20 italic">Scanning the global frequencies...</p>
                )}
              </div>
            </motion.div>

              {/* Sorcerer's Reasoning Trigger */}
              <button 
                onClick={consultOracle}
                disabled={reasoningLoading || !analysis}
                className="order-2 glass-card rounded-2xl p-6 flex flex-col items-center justify-center gap-6 group hover:border-nebula-blue/50 transition-all text-center min-h-[400px] lg:h-full relative overflow-hidden"
              >
                <div className="absolute inset-0 bg-gradient-to-br from-nebula-blue/20 via-transparent to-nebula-purple/20 opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
                <div className="relative w-24 h-24 rounded-full overflow-hidden bg-gradient-to-br from-nebula-blue via-nebula-purple to-nebula-blue/80 animate-pulse shadow-[0_0_60px_rgba(0,210,255,0.6)] group-hover:shadow-[0_0_90px_rgba(0,210,255,0.8)] group-hover:scale-110 transition-all duration-700 border border-white/40 backdrop-blur-md">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.5)_0%,transparent_50%)]" />
                  <Circle className="absolute inset-0 m-auto text-white fill-white/20" size={40} />
                </div>
                <div className="space-y-2 relative">
                  <span className="block text-xs uppercase tracking-[0.3em] font-black text-white/90 group-hover:text-nebula-blue transition-colors nebula-text-glow">Listen to Sorcerer's Reasoning</span>
                  <p className="text-[10px] text-white/40 italic tracking-widest uppercase">Invoke the deep market intelligence</p>
                </div>
                
                {reasoningLoading && (
                  <div className="absolute inset-0 bg-black/60 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center gap-3">
                    <Loader2 className="animate-spin text-nebula-blue" size={32} />
                    <p className="text-[10px] uppercase tracking-[0.3em] text-white/60">Consulting the Obsidian Glass...</p>
                  </div>
                )}
              </button>

              {/* Image Analysis Section (Visual Oracle) */}
              <div className="order-5 glass-card rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-white/40">Visual Oracle</h3>
                  <label className="cursor-pointer text-nebula-blue hover:text-white transition-colors">
                    <ImageIcon size={18} />
                    <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
                  </label>
                </div>
                
                {uploadingImage ? (
                  <div className="flex flex-col items-center py-8 gap-3">
                    <Loader2 className="animate-spin text-nebula-blue" size={24} />
                    <p className="text-[10px] uppercase tracking-widest opacity-40">Analyzing Chart...</p>
                  </div>
                ) : imageAnalysis ? (
                  <div className="space-y-3">
                    <p className="text-xs text-white/70 leading-relaxed bg-black/30 p-4 rounded-xl border border-white/5">
                      {imageAnalysis}
                    </p>
                    <button onClick={() => setImageAnalysis(null)} className="text-[10px] uppercase tracking-widest text-white/20 hover:text-white transition-colors">Clear Analysis</button>
                  </div>
                ) : (
                  <p className="text-[10px] text-white/30 leading-relaxed italic">
                    Upload a chart screenshot for the Oracle to perform deep visual pattern recognition.
                  </p>
                )}
              </div>

              {/* Watchlist Section */}
              {user && (
                <div className="order-6 glass-card rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-white/40">Watchlist</h3>
                      <button 
                        onClick={() => toggleWatchlist(symbol)}
                        className="text-[10px] uppercase tracking-widest text-nebula-blue hover:text-white transition-colors"
                      >
                        {watchlist.some(i => i.symbol === symbol) ? `Remove ${symbol.split('/')[0]}` : `Add ${symbol.split('/')[0]}`}
                      </button>
                  </div>
                  <div className="space-y-2 max-h-[120px] overflow-y-auto pr-2 custom-scrollbar">
                    {watchlist.length === 0 ? (
                      <p className="text-[10px] text-white/30 italic">No symbols tracked yet.</p>
                    ) : (
                      watchlist.map((item) => (
                        <div key={item.symbol} className="flex justify-between items-center bg-black/30 p-3 rounded-xl border border-white/5">
                          <span className="text-sm font-bold">{item.symbol}</span>
                          <button 
                            onClick={() => deleteDoc(doc(db, 'users', user.uid, 'watchlist', item.symbol))}
                            className="text-white/20 hover:text-red-500 transition-colors"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            {/* Sorcerer Reasoning */}
            <AnimatePresence>
              {(reasoningLoading || sorcererReasoning) && (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="order-7 glass-card rounded-2xl p-8 border-t-4 border-nebula-red space-y-6"
                >
                  <div className="flex items-center gap-3">
                    <BrainCircuit className="text-nebula-red" size={24} />
                    <h3 className="text-lg font-black uppercase tracking-widest">Sorcerer's Reasoning</h3>
                  </div>
                  
                  {reasoningLoading ? (
                    <div className="flex flex-col items-center py-12 gap-4">
                      <Loader2 className="animate-spin text-nebula-red" size={32} />
                      <p className="text-xs uppercase tracking-[0.3em] text-white/40 animate-pulse">Consulting the Obsidian Glass...</p>
                    </div>
                  ) : (
                    <div className="markdown-body text-sm leading-relaxed text-white/80">
                      <ReactMarkdown>{sorcererReasoning}</ReactMarkdown>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Gemini Search Grounding */}
            <div className="order-8 glass-card rounded-2xl p-6 space-y-6">
              <div className="flex items-center gap-3">
                <Search className="text-nebula-blue" size={20} />
                <h3 className="text-sm font-bold uppercase tracking-widest">Market Oracle Search</h3>
              </div>
              <div className="flex gap-3">
                <input 
                  type="text" 
                  value={geminiQuery}
                  onChange={(e) => setGeminiQuery(e.target.value)}
                  placeholder="Ask the Oracle about current market trends..."
                  className="flex-1 bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-nebula-blue transition-all"
                  onKeyDown={(e) => e.key === 'Enter' && handleGeminiSearch()}
                />
                <button 
                  onClick={handleGeminiSearch}
                  disabled={geminiLoading}
                  className="bg-gradient-to-r from-nebula-blue to-nebula-blue/80 hover:from-nebula-blue/90 hover:to-nebula-blue text-white px-6 py-3 rounded-xl font-bold transition-all disabled:opacity-50 shadow-lg shadow-nebula-blue/20"
                >
                  {geminiLoading ? <Loader2 className="animate-spin" size={20} /> : 'Ask'}
                </button>
              </div>

              {geminiResult && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="space-y-4 bg-black/30 p-6 rounded-xl border border-white/5"
                >
                  <p className="text-sm leading-relaxed text-white/80">{geminiResult.text}</p>
                  {geminiResult.sources && geminiResult.sources.length > 0 && (
                    <div className="pt-4 border-t border-white/5">
                      <p className="text-[10px] uppercase tracking-widest text-white/30 mb-2">Grounding Sources</p>
                      <div className="flex flex-wrap gap-2">
                        {geminiResult.sources.map((source, i) => (
                          <a 
                            key={i} 
                            href={source.uri} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-[10px] bg-white/5 hover:bg-white/10 px-2 py-1 rounded flex items-center gap-1 transition-all"
                          >
                            {source.title} <ExternalLink size={10} />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </div>
          </div>

          {/* Sidebar Column */}
          <div className="contents lg:col-span-1 lg:block lg:space-y-6">
            {/* Account Settings Card */}
            <div className="order-9 bg-black/40 p-5 rounded-2xl border border-white/5 space-y-4 backdrop-blur-md">
              <div className="flex items-center gap-2 text-nebula-blue">
                <LayoutGrid size={14} />
                <span className="text-[10px] uppercase tracking-widest font-bold">Planner Settings</span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[9px] opacity-40 uppercase">Account Balance</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30 text-xs">$</span>
                    <input 
                      type="number" 
                      value={accountConfig.balance}
                      onChange={(e) => setAccountConfig({ ...accountConfig, balance: Number(e.target.value) })}
                      className="w-full bg-white/5 border border-white/10 rounded-lg pl-6 pr-3 py-2 text-xs focus:outline-none focus:border-nebula-blue transition-all"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] opacity-40 uppercase">Risk Per Trade (%)</label>
                  <input 
                    type="number" 
                    value={accountConfig.risk}
                    onChange={(e) => setAccountConfig({ ...accountConfig, risk: Number(e.target.value) })}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-nebula-blue transition-all"
                  />
                </div>
              </div>
              <button 
                onClick={fetchData}
                className="w-full py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-[10px] uppercase tracking-widest font-bold transition-all"
              >
                Recalculate Plan
              </button>
            </div>

              {/* Oracle Decision (Analysis Card) */}
              <AnimatePresence mode="wait">
                {analysis && (
                  <motion.div
                    key={analysis.action}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className={`order-3 p-8 rounded-3xl border-2 flex flex-col items-center text-center gap-6 shadow-2xl ${
                      analysis.action === 'LONG' ? 'bg-green-500/10 border-green-500/30' : 
                      analysis.action === 'SHORT' ? 'bg-red-500/10 border-red-500/30' : 
                      'bg-white/5 border-white/10'
                    }`}
                  >
                  <div className={`w-20 h-20 rounded-full flex items-center justify-center ${
                    analysis.action === 'LONG' ? 'bg-green-500 text-black' : 
                    analysis.action === 'SHORT' ? 'bg-red-500 text-white' : 
                    'bg-white/20 text-white'
                  }`}>
                    {analysis.action === 'LONG' ? <TrendingUp size={40} /> : 
                     analysis.action === 'SHORT' ? <TrendingDown size={40} /> : 
                     <Clock size={40} />}
                  </div>
                  
                  <div>
                    <h2 className="text-4xl font-black tracking-tighter mb-1">{analysis.action}</h2>
                    <p className="text-sm font-mono opacity-60 uppercase tracking-widest">Oracle Decision</p>
                  </div>

                  <div className="w-full h-px bg-white/10" />

                  <div className="space-y-4 text-left w-full">
                    <div className="flex justify-between items-end">
                      <span className="text-[10px] uppercase tracking-wider opacity-40">Confidence</span>
                      <span className="text-xl font-bold">{(analysis.confidence * 100).toFixed(0)}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${analysis.confidence * 100}%` }}
                        className={`h-full ${
                          analysis.action === 'LONG' ? 'bg-green-500' : 
                          analysis.action === 'SHORT' ? 'bg-red-500' : 
                          'bg-white'
                        }`}
                      />
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed text-white/70 italic">
                    "{analysis.explanation}"
                  </p>

                  {/* Oracle Breakdown */}
                  <div className="w-full space-y-3 pt-4">
                    <p className="text-[10px] uppercase tracking-widest text-white/30 text-center mb-4">Oracle Ensemble Breakdown</p>
                    <div className="grid grid-cols-2 gap-3">
                      <OracleMiniCard 
                        title="Technical" 
                        score={analysis.oracles.technical.score} 
                        icon={<Zap size={12} />} 
                        explanation={analysis.oracles.technical.explanation}
                      />
                      <OracleMiniCard 
                        title="Temporal" 
                        score={analysis.oracles.temporal.score} 
                        icon={<Clock size={12} />} 
                        explanation={analysis.oracles.temporal.explanation}
                      />
                      <OracleMiniCard 
                        title="Esoteric" 
                        score={analysis.oracles.esoteric.score} 
                        icon={<Moon size={12} />} 
                        explanation={analysis.oracles.esoteric.explanation}
                      />
                      <OracleMiniCard 
                        title="Macro" 
                        score={analysis.oracles.macro.score} 
                        icon={<Circle size={12} className="fill-white/20" />} 
                        explanation={analysis.oracles.macro.explanation}
                      />
                      <OracleMiniCard 
                        title="Classical" 
                        score={analysis.oracles.classical.score} 
                        icon={<BookOpen size={12} />} 
                        explanation={analysis.oracles.classical.explanation}
                      />
                      <OracleMiniCard 
                        title="Equations" 
                        score={analysis.oracles.equations.score} 
                        icon={<Cpu size={12} />} 
                        explanation={analysis.oracles.equations.explanation}
                      />
                      <OracleMiniCard 
                        title="RL Apprentice" 
                        score={analysis.oracles.rlApprentice.score} 
                        icon={<History size={12} />} 
                        explanation={analysis.oracles.rlApprentice.explanation}
                      />
                      <OracleMiniCard 
                        title="Sentiment" 
                        score={analysis.oracles.sentiment?.score ?? 0} 
                        icon={<Globe size={12} />} 
                        explanation={analysis.oracles.sentiment?.explanation ?? "Analyzing global sentiment..."}
                      />
                      <OracleMiniCard 
                        title="Macro Corr" 
                        score={analysis.oracles.macroCorrelation?.score ?? 0} 
                        icon={<BarChart size={12} />} 
                        explanation={analysis.oracles.macroCorrelation?.explanation ?? "Calculating correlations..."}
                      />
                    </div>
                  </div>

                  {/* Stress Test */}
                  {analysis.stressTest && (
                    <div className="w-full bg-nebula-blue/5 border border-nebula-blue/20 p-4 rounded-xl space-y-3 text-left backdrop-blur-sm">
                      <div className="flex items-center gap-2 text-nebula-blue">
                        <ShieldAlert size={14} />
                        <span className="text-[10px] uppercase tracking-widest font-bold">High-Fidelity Stress Test</span>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-[9px] opacity-40 uppercase">Survival Prob</p>
                          <p className="text-sm font-bold">{(analysis.stressTest.survivalProbability * 100).toFixed(1)}%</p>
                        </div>
                        <div>
                          <p className="text-[9px] opacity-40 uppercase">Risk of Ruin</p>
                          <p className="text-sm font-bold text-nebula-red">{(analysis.stressTest.riskOfRuin * 100).toFixed(1)}%</p>
                        </div>
                      </div>
                      <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-nebula-blue" 
                          style={{ width: `${analysis.stressTest.survivalProbability * 100}%` }} 
                        />
                      </div>
                      <p className="text-[9px] text-white/40 italic">Simulated 1,000 nightmare scenarios including flash crashes.</p>
                    </div>
                  )}

                  {/* Trade Plan */}
                  {analysis.tradePlan && (
                    <div className="w-full bg-black/40 p-5 rounded-2xl border border-white/5 space-y-4 text-left backdrop-blur-md">
                      <p className="text-[10px] uppercase tracking-widest text-nebula-red font-bold">Sorcerer's Trade Plan</p>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-[9px] opacity-40 uppercase">Entry</p>
                          <p className="text-sm font-bold">${analysis.tradePlan.entry.toLocaleString()}</p>
                        </div>
                        <div>
                          <p className="text-[9px] opacity-40 uppercase">Stop Loss</p>
                          <p className="text-sm font-bold text-red-400">${analysis.tradePlan.sl.toLocaleString()}</p>
                        </div>
                        <div>
                          <p className="text-[9px] opacity-40 uppercase">Target 1</p>
                          <p className="text-sm font-bold text-nebula-blue">${analysis.tradePlan.tp1.toLocaleString()}</p>
                        </div>
                        <div>
                          <p className="text-[9px] opacity-40 uppercase">Target 2</p>
                          <p className="text-sm font-bold text-nebula-blue">${analysis.tradePlan.tp2.toLocaleString()}</p>
                        </div>
                      </div>
                      
                      {/* Risk Management Section */}
                      <div className="pt-4 border-t border-white/5 grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-[9px] opacity-40 uppercase">Position Size</p>
                          <p className="text-sm font-bold text-nebula-red">
                            {analysis.tradePlan.positionSize?.toFixed(4)} {symbol.split('/')[0]}
                          </p>
                          <p className="text-[8px] text-white/20 italic">Risk: ${analysis.tradePlan.riskAmount?.toFixed(2)}</p>
                        </div>
                        <div>
                          <p className="text-[9px] opacity-40 uppercase">RR Ratio</p>
                          <p className="text-sm font-bold text-green-400">
                            1 : {analysis.tradePlan.riskRewardRatio?.toFixed(2)}
                          </p>
                          <p className="text-[8px] text-white/20 italic">Risk-Reward Efficiency</p>
                        </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Sorcerer's Guild */}
            <div className="order-10 glass-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-white/40">Sorcerer's Guild</h3>
                <button 
                  onClick={runBacktest}
                  disabled={backtesting}
                  className="text-[10px] uppercase tracking-widest text-nebula-red hover:text-white transition-colors flex items-center gap-2 nebula-text-glow"
                >
                  <BarChart3 size={14} />
                  {backtesting ? 'Backtesting...' : 'Run Backtest'}
                </button>
              </div>
              
              {backtestResult && (
                <div className="bg-black/30 p-4 rounded-xl border border-white/5 space-y-4">
                  <div className="flex justify-between items-center">
                    <div className="text-center">
                      <p className="text-[10px] text-white/40 uppercase font-bold">Total PnL</p>
                      <p className={`text-lg font-bold ${backtestResult.pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {(backtestResult.pnl * 100).toFixed(2)}%
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="text-[10px] text-white/40 uppercase font-bold">Trades</p>
                      <p className="text-lg font-bold text-white">{backtestResult.trades}</p>
                    </div>
                  </div>

                  {/* Equity Curve Chart */}
                  <div className="h-32 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={backtestResult.equity}>
                        <defs>
                          <linearGradient id="colorEquity" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#00d2ff" stopOpacity={0.3}/>
                            <stop offset="95%" stopColor="#00d2ff" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                        <XAxis dataKey="time" hide />
                        <YAxis hide domain={['auto', 'auto']} />
                        <RechartsTooltip 
                          contentStyle={{ backgroundColor: '#0a0a0a', border: '1px solid rgba(255,255,255,0.1)', fontSize: '10px' }}
                          itemStyle={{ color: '#00d2ff' }}
                          labelStyle={{ display: 'none' }}
                        />
                        <Area type="monotone" dataKey="value" stroke="#00d2ff" fillOpacity={1} fill="url(#colorEquity)" />
                      </AreaChart>
                    </ResponsiveContainer>
                    <div className="text-[9px] text-center text-white/20 uppercase tracking-widest mt-2">Equity Growth Simulation</div>
                  </div>
                </div>
              )}

              <ul className="space-y-3 text-xs text-white/60">
                <li className="flex gap-3">
                  <span className="text-nebula-red">01</span>
                  <span>Peter Brandt classical patterns observed in recent candles.</span>
                </li>
                <li className="flex gap-3">
                  <span className="text-nebula-red">02</span>
                  <span>RL Apprentice mentored by 9-year historical data.</span>
                </li>
                <li className="flex gap-3">
                  <span className="text-nebula-red">03</span>
                  <span>Search Grounding active: Real-time market intelligence.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    ) : activeTab === 'tools' ? (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8"
          >
            <div className="flex flex-col gap-2">
              <h2 className="text-3xl font-black tracking-tighter nebula-text-glow">Sorcerer's Tools</h2>
              <p className="text-sm text-white/40">Deep analysis and insights from individual oracles.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <ToolDetailCard 
                title="Technical Oracle"
                icon={<Zap className="text-yellow-400" />}
                score={analysis?.oracles.technical.score || 0}
                explanation={analysis?.oracles.technical.explanation || ""}
                insights={[
                  "Uses RSI (14) to identify overbought/oversold conditions.",
                  "Tracks EMA (50) for trend confirmation.",
                  "Calculates Fibonacci Retracements (0.618) from recent price action."
                ]}
              />
              <ToolDetailCard 
                title="Temporal Oracle"
                icon={<Clock className="text-nebula-blue" />}
                score={analysis?.oracles.temporal.score || 0}
                explanation={analysis?.oracles.temporal.explanation || ""}
                insights={[
                  "Analyzes Fibonacci Time Zones for cycle projections.",
                  "Identifies high-probability reversal windows based on candle counts.",
                  "Monitors volatility-adjusted time cycles."
                ]}
              />
              <ToolDetailCard 
                title="Esoteric Oracle"
                icon={<Moon className="text-purple-400" />}
                score={analysis?.oracles.esoteric.score || 0}
                explanation={analysis?.oracles.esoteric.explanation || ""}
                insights={[
                  "Tracks Moon Phases for lunar sentiment bias.",
                  "Simulates a Simple Harmonic Oscillator based on time-of-day frequencies.",
                  "Pulls Major Arcana Tarot cards for intuitive market mapping."
                ]}
              />
              <ToolDetailCard 
                title="Macro Oracle"
                icon={<Circle className="text-nebula-blue fill-nebula-blue/20" />}
                score={analysis?.oracles.macro.score || 0}
                explanation={analysis?.oracles.macro.explanation || ""}
                insights={[
                  "Monitors volume breakout relative to 20-period average.",
                  "Tracks price trend momentum for macro confirmation.",
                  "Integrates placeholder for on-chain accumulation data."
                ]}
              />
              <ToolDetailCard 
                title="Classical Oracle"
                icon={<BookOpen className="text-nebula-red" />}
                score={analysis?.oracles.classical.score || 0}
                explanation={analysis?.oracles.classical.explanation || ""}
                insights={[
                  "Peter Brandt / Edwards & Magee Classical Patterns.",
                  "Detects Head & Shoulders, Double Tops/Bottoms, and Rectangles.",
                  "Monitors major trendline breaks and support/resistance levels."
                ]}
              />
              <ToolDetailCard 
                title="Secret Equations"
                icon={<Cpu className="text-cyan-400" />}
                score={analysis?.oracles.equations?.score || 0}
                explanation={analysis?.oracles.equations?.explanation || ""}
                insights={[
                  "BTMAB 12-Equation Harmonic Oscillator logic.",
                  "Analyzes price resonance and mathematical frequency alignment.",
                  "Simulates complex oscillator interaction for mean-reversion signals."
                ]}
              />
              <ToolDetailCard 
                title="RL Apprentice"
                icon={<History className="text-pink-400" />}
                score={analysis?.oracles.rlApprentice?.score || 0}
                explanation={analysis?.oracles.rlApprentice?.explanation || "RL Apprentice is currently analyzing historical patterns."}
                insights={[
                  "Neural Network trained on market data from 2017 to present.",
                  "Acts like a pro trader mentored by senior expert traders.",
                  "Learns from classical patterns and historical price action repeats."
                ]}
              />
              <ToolDetailCard 
                title="Sentiment Engine"
                icon={<Globe className="text-orange-400" />}
                score={analysis?.oracles.sentiment?.score || 0}
                explanation={analysis?.oracles.sentiment?.explanation || "Consult the Sorcerer's Reasoning to activate sentiment analysis."}
                insights={[
                  "Real-time NLP analysis of global geopolitical news.",
                  "Scans for wars, elections, and major policy shifts.",
                  "Calculates sentiment bias from -1 to 1 based on search grounding."
                ]}
              />
              <ToolDetailCard 
                title="Macro Correlation"
                icon={<BarChart className="text-indigo-400" />}
                score={analysis?.oracles.macroCorrelation?.score || 0}
                explanation={analysis?.oracles.macroCorrelation?.explanation || "Consult the Sorcerer's Reasoning to analyze macro correlations."}
                insights={[
                  "Tracks correlation with DXY, Gold, and S&P 500.",
                  "Monitors US10Y Bond Yields and interest rate environments.",
                  "Identifies 'Risk-On' vs 'Risk-Off' global regimes."
                ]}
              />
            </div>
          </motion.div>
        ) : (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="glass-card p-8 rounded-3xl space-y-6">
                <h2 className="text-2xl font-bold uppercase tracking-tighter flex items-center gap-3">
                  <BookOpen size={24} className="text-nebula-blue" />
                  Onboarding
                </h2>
                <div className="space-y-4 text-sm text-white/60 leading-relaxed">
                  <p>Welcome to the BTMAB Oracle. You are now connected to the most advanced AI-driven market intelligence platform.</p>
                  <div className="space-y-3">
                    <div className="flex gap-4">
                      <div className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-[10px] font-bold shrink-0">01</div>
                      <p>Select your symbol and timeframe from the top navigation bar.</p>
                    </div>
                    <div className="flex gap-4">
                      <div className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-[10px] font-bold shrink-0">02</div>
                      <p>Analyze the technical chart and the Sorcerer's core verdict.</p>
                    </div>
                    <div className="flex gap-4">
                      <div className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-[10px] font-bold shrink-0">03</div>
                      <p>Consult the Sorcerer's Reasoning for deep AI insights and oracle scores.</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="glass-card p-8 rounded-3xl space-y-6">
                <h2 className="text-2xl font-bold uppercase tracking-tighter flex items-center gap-3">
                  <Zap size={24} className="text-nebula-red" />
                  How to Use
                </h2>
                <div className="space-y-4">
                  <div className="p-4 bg-white/5 rounded-xl border border-white/5 space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-widest text-nebula-blue">The Sorcerer's Reasoning</h4>
                    <p className="text-[10px] text-white/60">Click the crystal ball icon to trigger a deep search-grounded analysis. This activates the Sentiment and Macro oracles.</p>
                  </div>
                  <div className="p-4 bg-white/5 rounded-xl border border-white/5 space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-widest text-nebula-red">Visual Oracle</h4>
                    <p className="text-[10px] text-white/60">Upload a screenshot of your own chart. The Sorcerer will analyze your patterns and provide a second opinion.</p>
                  </div>
                  <div className="p-4 bg-white/5 rounded-xl border border-white/5 space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-widest text-white">Gemini Search</h4>
                    <p className="text-[10px] text-white/60">Use the search bar in the Tools tab to ask specific questions about market events or technical concepts.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="glass-card p-8 rounded-3xl space-y-8">
              <h2 className="text-2xl font-bold uppercase tracking-tighter text-center">Frequently Asked Questions</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[
                  { q: "What is the BTMAB Oracle?", a: "It's a hybrid intelligence platform combining classical technical analysis with advanced LLM-driven market sentiment and macro correlation data." },
                  { q: "How accurate is the Sorcerer?", a: "The Sorcerer uses Gemini 3.1 Pro with search grounding. While highly advanced, it is an AI tool and should be used as one of many inputs in your trading strategy." },
                  { q: "What does the 'Score' mean?", a: "Scores range from -1 (Extremely Bearish) to +1 (Extremely Bullish). 0 represents a neutral or uncertain market state." },
                  { q: "Why is the free tier limited?", a: "Deep AI analysis and real-time search grounding are computationally expensive. The free tier allows you to test the platform on BTC/USDT 1h." }
                ].map((faq, i) => (
                  <div key={i} className="space-y-2">
                    <h4 className="text-sm font-bold text-white/90">{faq.q}</h4>
                    <p className="text-xs text-white/50 leading-relaxed">{faq.a}</p>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </main>

      <footer className="max-w-7xl mx-auto p-6 border-t border-white/5 mt-12 space-y-8 backdrop-blur-md">
        <div className="flex flex-col md:flex-row justify-between items-center gap-8">
          <div className="space-y-2">
            <h4 className="text-sm font-black uppercase tracking-[0.3em] nebula-text-glow">The Sorcerer's Newsletter</h4>
            <p className="text-[10px] text-white/40 uppercase tracking-widest">Receive the Daily Reasoning in your obsidian glass.</p>
          </div>
          
          {user ? (
            <button 
              onClick={subscribeNewsletter}
              disabled={subscribing}
              className={`flex items-center gap-3 px-8 py-4 rounded-2xl font-bold transition-all shadow-2xl ${
                subscribed 
                  ? 'bg-white/5 border border-white/10 text-white/40 hover:text-nebula-red hover:border-nebula-red/50' 
                  : 'bg-gradient-to-r from-nebula-red to-nebula-red/80 text-white shadow-nebula-red/20'
              }`}
            >
              {subscribing ? <Loader2 className="animate-spin" size={18} /> : <Mail size={18} />}
              {subscribed ? 'Unsubscribe from Guild' : 'Join the Guild Newsletter'}
            </button>
          ) : (
            <p className="text-[10px] text-white/20 italic">Connect your soul to subscribe to the newsletter.</p>
          )}
        </div>

        <div className="flex justify-between items-center pt-8 border-t border-white/5 text-[10px] uppercase tracking-widest text-white/30">
          <span className="nebula-text-glow">&copy; 2026 BTMAB ORACLE</span>
          <div className="flex gap-6">
            <a href="#" className="hover:text-nebula-blue transition-colors">Documentation</a>
            <a href="#" className="hover:text-nebula-red transition-colors">Sorcerer's Guild</a>
          </div>
        </div>

        <div className="pt-8 border-t border-white/5 space-y-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="text-nebula-blue" size={16} />
            <h4 className="text-[10px] font-black uppercase tracking-[0.2em]">Legal Disclaimer & Risk Warning</h4>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-[9px] text-white/20 leading-relaxed uppercase tracking-widest font-medium">
            <div className="space-y-3">
              <p>BTMAB Oracle is an experimental AI-driven market analysis tool. All insights, signals, and reasoning provided are for informational and educational purposes only.</p>
              <p className="text-nebula-red/40 font-bold">NOT FINANCIAL ADVICE: We are not financial advisors. Trading cryptocurrencies and financial instruments involves significant risk of loss.</p>
            </div>
            <div className="space-y-3">
              <p>DO YOUR OWN RESEARCH (DYOR): You are solely responsible for your own trading decisions. Past performance is not indicative of future results.</p>
              <p>By using this platform, you acknowledge that the Sorcerer's insights are algorithmic interpretations and should not be the sole basis for any investment.</p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

function ToolDetailCard({ title, icon, score, explanation, insights }: { title: string, icon: React.ReactNode, score: number, explanation: string, insights: string[] }) {
  const color = score > 0.2 ? 'text-nebula-blue' : score < -0.2 ? 'text-nebula-red' : 'text-white/60';
  
  return (
    <div className="glass-card glass-card-hover rounded-2xl p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white/5 rounded-xl flex items-center justify-center border border-white/10">
            {icon}
          </div>
          <div>
            <h3 className="text-sm font-bold uppercase tracking-widest">{title}</h3>
            <p className={`text-xs font-bold ${color}`}>Score: {(score * 100).toFixed(0)}</p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="bg-black/30 p-4 rounded-xl border border-white/5">
          <p className="text-[10px] uppercase tracking-widest text-white/30 mb-2">Current Verdict</p>
          <p className="text-sm text-white/80 italic">"{explanation}"</p>
        </div>

        <div className="space-y-3">
          <p className="text-[10px] uppercase tracking-widest text-white/30">Oracle Insights</p>
          <ul className="space-y-2">
            {insights.map((insight, i) => (
              <li key={i} className="flex gap-3 text-xs text-white/60">
                <span className="text-nebula-red">•</span>
                <span>{insight}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, color }: { icon: React.ReactNode, label: string, value: string, color: string }) {
  return (
    <div className="glass-card p-4 rounded-xl flex flex-col gap-2">
      <div className="opacity-40">{icon}</div>
      <div>
        <p className="text-[9px] uppercase tracking-wider opacity-40 font-bold">{label}</p>
        <p className={`text-sm font-bold ${color}`}>{value}</p>
      </div>
    </div>
  );
}

function OracleMiniCard({ title, score, icon, explanation }: { title: string, score: number, icon: React.ReactNode, explanation: string }) {
  const color = score > 0.2 ? 'text-nebula-blue' : score < -0.2 ? 'text-nebula-red' : 'text-white/60';
  const bg = score > 0.2 ? 'bg-nebula-blue/5' : score < -0.2 ? 'bg-nebula-red/5' : 'bg-white/5';
  
  return (
    <div className={`${bg} border border-white/5 p-3 rounded-xl space-y-1 group relative cursor-help backdrop-blur-sm`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="opacity-40">{icon}</span>
          <span className="text-[9px] uppercase tracking-wider font-bold opacity-60">{title}</span>
        </div>
        <span className={`text-[10px] font-bold ${color}`}>{(score * 100).toFixed(0)}</span>
      </div>
      <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden">
        <div 
          className={`h-full ${score > 0 ? 'bg-nebula-blue' : 'bg-nebula-red'}`} 
          style={{ width: `${Math.abs(score) * 100}%` }} 
        />
      </div>
      
      {/* Tooltip */}
      <div className="absolute bottom-full left-0 mb-2 w-48 bg-black/90 backdrop-blur-xl border border-white/10 p-3 rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50 shadow-2xl">
        <p className="text-[9px] text-white/80 leading-relaxed">{explanation}</p>
      </div>
    </div>
  );
}

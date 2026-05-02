/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Plus, Minus, ShoppingCart, TrendingUp, History, Settings, Package, 
  Trash2, Eye, EyeOff, Save, Key, Download, Upload, Printer, 
  Share2, ArrowLeft, ArrowRight, CheckCircle, AlertTriangle, LogOut,
  Tag
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Types ---
interface Product {
  id: string;
  name: string;
  buyPrice: number;
  sellPrice: number;
  stock: number;
  hidden: boolean;
}

interface SaleItem {
  productId: string;
  name: string;
  quantity: number;
  sellPrice: number;
  buyPrice: number;
  total: number;
  capital: number;
  profit: number;
  gap: number;
}

interface SaleRecord {
  id: string;
  timestamp: string;
  items: SaleItem[];
  totalSales: number;
  totalCapital: number;
  totalProfit: number;
  totalGap: number;
  type: 'sale' | 'refund';
}

interface DailySummary {
  date: string;
  salesCount: number;
  totalRevenue: number;
  totalProfit: number;
  totalCapital: number;
  totalGap: number;
  itemsSold: Record<string, number>;
}

// --- Initial Data ---
const INITIAL_PRODUCTS: Product[] = [
  { id: '1', name: 'اسكيمو', buyPrice: 2600, sellPrice: 3500, stock: 180, hidden: false },
  { id: '2', name: 'اكريم صغير', buyPrice: 2600, sellPrice: 3000, stock: 180, hidden: false },
  { id: '3', name: 'اكريم عائلة متوسط', buyPrice: 17000, sellPrice: 25000, stock: 8, hidden: false },
  { id: '4', name: 'اكريم عائلة كبير', buyPrice: 27000, sellPrice: 35000, stock: 6, hidden: false },
  { id: '5', name: 'اكريم عائلة صغير', buyPrice: 5500, sellPrice: 8000, stock: 24, hidden: false },
  { id: '6', name: 'سكوبيدو', buyPrice: 4500, sellPrice: 6000, stock: 40, hidden: false },
  { id: '7', name: 'كورنيطو', buyPrice: 4700, sellPrice: 6000, stock: 100, hidden: false },
];

export default function App() {
  // --- State ---
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [history, setHistory] = useState<SaleRecord[]>([]);
  const [dailySummaries, setDailySummaries] = useState<DailySummary[]>([]);
  const [recoveryPool, setRecoveryPool] = useState(0);
  const [password, setPassword] = useState('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isSetup, setIsSetup] = useState(false);
  const [notifications, setNotifications] = useState<{ id: number; text: string; type: 'success' | 'warning' }[]>([]);
  
  // Modals
  const [activeModal, setActiveModal] = useState<'none' | 'settings' | 'history' | 'report' | 'add' | 'edit-stock' | 'edit-prices'>('none');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // --- Persistence ---
  useEffect(() => {
    const savedData = localStorage.getItem('ice_sales_data');
    if (savedData) {
      const parsed = JSON.parse(savedData);
      setProducts(parsed.products || INITIAL_PRODUCTS);
      setHistory(parsed.history || []);
      setDailySummaries(parsed.dailySummaries || []);
      setRecoveryPool(parsed.recoveryPool || 0);
      setPassword(parsed.password || '');
      setIsSetup(!!parsed.password);
    } else {
      setProducts(INITIAL_PRODUCTS);
    }
    
    // PWA Setup
    setupPWA();
  }, []);

  useEffect(() => {
    if (products.length > 0) {
      localStorage.setItem('ice_sales_data', JSON.stringify({
        products, history, dailySummaries, recoveryPool, password
      }));
    }
  }, [products, history, dailySummaries, recoveryPool, password]);

  // --- Helpers ---
  const notify = (text: string, type: 'success' | 'warning' = 'success') => {
    const id = Date.now();
    setNotifications(prev => [...prev, { id, text, type }]);
    setTimeout(() => setNotifications(prev => prev.filter(n => n.id !== id)), 3000);
  };

  const setupPWA = () => {
    const manifest = {
      name: "سجل المبيعات الذكي",
      short_name: "المبيعات",
      start_url: ".",
      display: "standalone",
      background_color: "#0c0e14",
      theme_color: "#4f8ef7",
      icons: [{ src: "icon.png", sizes: "512x512", type: "image/png" }]
    };
    
    const manifestBlob = new Blob([JSON.stringify(manifest)], { type: 'application/json' });
    const manifestURL = URL.createObjectURL(manifestBlob);
    const link = document.createElement('link');
    link.rel = 'manifest';
    link.href = manifestURL;
    document.head.appendChild(link);
    
    // Simple canvas based icon
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#4f8ef7';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = 'white';
      ctx.font = 'bold 300px Cairo';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', 256, 256);
    }
  };

  const roundDown500 = (price: number) => Math.floor(price / 500) * 500;

  const currentSummary = useMemo(() => {
    let totalSales = 0;
    let totalCapital = 0;
    let totalProfit = 0;
    let totalGap = 0;
    const selectedItems: SaleItem[] = [];

    Object.entries(cart).forEach(([id, qty]) => {
      const quantity = Number(qty);
      if (quantity <= 0) return;
      const p = products.find(x => x.id === id);
      if (!p) return;

      const roundedBuy = roundDown500(p.buyPrice);
      const gapPerUnit = p.buyPrice - roundedBuy;
      const itemTotal = p.sellPrice * quantity;
      const itemCapital = roundedBuy * quantity;
      const itemProfit = (p.sellPrice - p.buyPrice) * quantity;
      const itemGap = gapPerUnit * quantity;

      totalSales += itemTotal;
      totalCapital += itemCapital;
      totalProfit += itemProfit;
      totalGap += itemGap;

      selectedItems.push({
        productId: id,
        name: p.name,
        quantity: quantity,
        sellPrice: p.sellPrice,
        buyPrice: p.buyPrice,
        total: itemTotal,
        capital: itemCapital,
        profit: itemProfit,
        gap: itemGap
      });
    });

    return { totalSales, totalCapital, totalProfit, totalGap, selectedItems };
  }, [cart, products]);

  // --- Actions ---
  const handleLogin = (entered: string) => {
    if (entered === password) {
      setIsLoggedIn(true);
    } else {
      notify('كلمة المرور خاطئة', 'warning');
    }
  };

  const handleSetPassword = (newPass: string) => {
    if (newPass.length < 4) return notify('كلمة المرور قصيرة جداً', 'warning');
    setPassword(newPass);
    setIsSetup(true);
    setIsLoggedIn(true);
    notify('تم إنشاء كلمة المرور بنجاح');
  };

  const updateCart = (id: string, delta: number) => {
    const current = cart[id] || 0;
    const p = products.find(x => x.id === id);
    if (!p) return;
    
    const next = Math.max(0, current + delta);
    if (next > p.stock) return notify('الكمية المطلوبة أكبر من المخزون', 'warning');
    
    setCart(prev => ({ ...prev, [id]: next }));
  };

  const confirmSale = () => {
    if (currentSummary.selectedItems.length === 0) return;
    
    // Decrement Stock
    const newProducts = [...products];
    currentSummary.selectedItems.forEach(item => {
      const idx = newProducts.findIndex(p => p.id === item.productId);
      if (idx !== -1) {
        newProducts[idx].stock -= item.quantity;
      }
    });
    
    const record: SaleRecord = {
      id: Date.now().toString(),
      timestamp: new Date().toISOString(),
      items: currentSummary.selectedItems,
      totalSales: currentSummary.totalSales,
      totalCapital: currentSummary.totalCapital,
      totalProfit: currentSummary.totalProfit,
      totalGap: currentSummary.totalGap,
      type: 'sale'
    };
    
    setProducts(newProducts);
    setHistory(prev => [record, ...prev]);
    setRecoveryPool(prev => prev + currentSummary.totalGap);
    setCart({});
    notify('تمت عملية البيع بنجاح');

    // Check low stock
    newProducts.forEach(p => {
      if (p.stock <= 3) notify(`تنبيه: مخزون ${p.name} قليل (${p.stock})`, 'warning');
    });
  };

  const refundPool = () => {
    if (recoveryPool <= 0) return;
    
    const amount = recoveryPool;
    setRecoveryPool(0);
    
    const record: SaleRecord = {
      id: Date.now().toString(),
      timestamp: new Date().toISOString(),
      items: [],
      totalSales: 0,
      totalCapital: amount,
      totalProfit: 0,
      totalGap: 0,
      type: 'refund'
    };
    
    setHistory(prev => [record, ...prev]);
    notify(`تم استرداد ${amount.toLocaleString()} إلى رأس المال`);
  };

  const closeDay = () => {
    const today = new Date().toISOString().split('T')[0];
    const todaySales = history.filter(h => h.timestamp.startsWith(today) && h.type === 'sale');
    
    const summary: DailySummary = {
      date: today,
      salesCount: todaySales.length,
      totalRevenue: todaySales.reduce((acc, s) => acc + s.totalSales, 0),
      totalProfit: todaySales.reduce((acc, s) => acc + s.totalProfit, 0),
      totalCapital: todaySales.reduce((acc, s) => acc + s.totalCapital, 0),
      totalGap: todaySales.reduce((acc, s) => acc + s.totalGap, 0),
      itemsSold: {}
    };

    todaySales.forEach(s => {
      s.items.forEach(i => {
        summary.itemsSold[i.name] = (summary.itemsSold[i.name] || 0) + i.quantity;
      });
    });

    setDailySummaries(prev => [summary, ...prev]);
    setActiveModal('report');
  };

  const exportData = () => {
    const data = JSON.stringify({ products, history, dailySummaries, recoveryPool, password });
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_${new Date().toLocaleDateString()}.json`;
    a.click();
  };

  const importData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        setProducts(parsed.products);
        setHistory(parsed.history);
        setDailySummaries(parsed.dailySummaries);
        setRecoveryPool(parsed.recoveryPool);
        setPassword(parsed.password);
        notify('تم استيراد البيانات بنجاح');
      } catch {
        notify('فشل في قراءة الملف', 'warning');
      }
    };
    reader.readAsText(file);
  };

  // --- UI Components ---
  if (!isLoggedIn) {
    return (
      <div className="flex items-center justify-center min-h-screen p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md p-8 bg-[#1a1c23] border border-[#2d313d] rounded-2xl shadow-xl"
        >
          <div className="flex justify-center mb-6">
            <div className="p-4 rounded-full bg-[#4f8ef7]/10">
              <Key className="w-12 h-12 text-[#4f8ef7]" />
            </div>
          </div>
          <h1 className="mb-2 text-2xl font-bold text-center">
            {isSetup ? 'تسجيل الدخول' : 'إعداد كلمة المرور'}
          </h1>
          <p className="mb-8 text-sm text-center text-slate-400">
            {isSetup ? 'أدخل كلمة المرور للوصول إلى النظام' : 'برجاء إنشاء كلمة مرور لحماية بياناتك'}
          </p>
          <input 
            type="password" 
            autoFocus
            className="w-full px-4 py-3 mb-4 text-center text-2xl tracking-widest bg-[#0c0e14] border border-[#2d313d] rounded-xl outline-none focus:border-[#4f8ef7]"
            placeholder="****"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                isSetup ? handleLogin(e.currentTarget.value) : handleSetPassword(e.currentTarget.value);
              }
            }}
          />
          <button 
            onClick={() => {
              const input = document.querySelector('input') as HTMLInputElement;
              isSetup ? handleLogin(input.value) : handleSetPassword(input.value);
            }}
            className="w-full py-3 font-semibold text-white transition-all bg-[#4f8ef7] rounded-xl hover:bg-[#3d7ae6]"
          >
            دخول النظام
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 lg:p-8 font-sans">
      {/* Top Navbar */}
      <header className="flex flex-col items-center justify-between gap-4 p-4 mb-8 bg-[#1a1c23] border border-[#2d313d] rounded-2xl md:flex-row shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-[#4f8ef7]/10">
            <TrendingUp className="w-6 h-6 text-[#4f8ef7]" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">سجل المبيعات الذكي</h1>
        </div>
        
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button onClick={() => setActiveModal('history')} className="flex items-center gap-2 px-4 py-2 text-sm font-medium transition-all bg-slate-800 rounded-lg hover:bg-slate-700">
            <History className="w-4 h-4" /> السجل
          </button>
          <button onClick={() => setActiveModal('report')} className="flex items-center gap-2 px-4 py-2 text-sm font-medium transition-all bg-emerald-900/40 text-emerald-400 border border-emerald-800/50 rounded-lg hover:bg-emerald-900/60">
            <CheckCircle className="w-4 h-4" /> التقرير
          </button>
          <button onClick={() => setActiveModal('settings')} className="flex items-center gap-2 px-4 py-2 text-sm font-medium transition-all bg-slate-800 rounded-lg hover:bg-slate-700">
            <Settings className="w-4 h-4" /> الإعدادات
          </button>
          <button onClick={() => setIsLoggedIn(false)} className="p-2 text-rose-400 transition-all bg-rose-900/20 rounded-lg hover:bg-rose-900/40">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Column: Products Grid */}
        <div className="lg:col-span-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Package className="w-5 h-5 text-[#4f8ef7]" /> قائمة المنتجات
            </h2>
            <div className="flex gap-2">
               <button onClick={() => setActiveModal('add')} className="p-2 text-sm transition-all bg-blue-600 rounded-lg hover:bg-blue-500">
                 + إضافة سلعة
               </button>
            </div>
          </div>
          
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {products.map(product => {
              if (product.hidden) return null;
              const cartQty = cart[product.id] || 0;
              const hasGap = product.buyPrice - roundDown500(product.buyPrice) > 0;
              
              return (
                <motion.div 
                  layout
                  key={product.id}
                  className={`relative p-6 transition-all bg-brand-surface border ${cartQty > 0 ? 'border-brand-primary shadow-[0_10px_30px_rgba(59,130,246,0.15)] ring-1 ring-brand-primary/50' : 'border-[#2d313d]'} rounded-3xl overflow-hidden group shadow-lg`}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="font-black text-xl leading-tight mb-1">{product.name}</h3>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-brand-bg text-[10px] font-black text-slate-500 border border-[#2d313d]">المخزون: {product.stock}</span>
                         {product.stock <= 5 && <span className="px-2 py-0.5 rounded-md bg-brand-danger/20 text-[10px] font-black text-brand-danger animate-pulse">مخزون منخفض!</span>}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1 mb-6 text-sm text-slate-400 font-medium">
                    <div className="flex justify-between items-center">
                      <span>سعر الشراء:</span>
                      <span className="text-slate-100 font-mono bg-slate-800/50 px-2 py-0.5 rounded-md">{product.buyPrice.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>سعر البيع:</span>
                      <span className="text-brand-primary font-mono bg-brand-primary/10 px-2 py-0.5 rounded-md">{product.sellPrice.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between items-center pt-2 mt-2 border-t border-slate-800/50">
                      <span className="text-xs">الربح للقطعة:</span>
                      <span className="text-brand-success font-bold font-mono">{(product.sellPrice - product.buyPrice).toLocaleString()}</span>
                    </div>
                  </div>

                  {cartQty > 0 && (
                    <div className="p-3 mb-4 rounded-xl bg-[#0c0e14] border border-[#2d313d] text-[11px] space-y-1">
                      <div className="flex justify-between">
                        <span>إجمالي المبيع:</span>
                        <span className="font-bold">{(product.sellPrice * cartQty).toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>رأس مال مسترد:</span>
                        <span className="text-blue-400 font-bold">{(roundDown500(product.buyPrice) * cartQty).toLocaleString()}</span>
                      </div>
                      {hasGap && (
                        <div className="flex justify-between text-orange-400">
                          <span>فرق استرداد:</span>
                          <span className="font-bold underline">{( (product.buyPrice - roundDown500(product.buyPrice)) * cartQty).toLocaleString()}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-3">
                    <button 
                      onClick={() => updateCart(product.id, -1)}
                      className="p-2 transition-all bg-[#0c0e14] border border-[#2d313d] rounded-xl hover:bg-slate-800"
                    >
                      <Minus className="w-5 h-5 text-slate-400" />
                    </button>
                    <input 
                      type="number"
                      value={cartQty}
                      onChange={(e) => {
                        const val = parseInt(e.target.value) || 0;
                        const diff = val - cartQty;
                        updateCart(product.id, diff);
                      }}
                      className="w-full text-center text-xl font-bold bg-[#0c0e14] border border-[#2d313d] rounded-xl py-2 appearance-none"
                    />
                    <button 
                      onClick={() => updateCart(product.id, 1)}
                      className="p-2 transition-all bg-[#4f8ef7]/10 border border-[#4f8ef7]/30 rounded-xl hover:bg-[#4f8ef7]/20"
                    >
                      <Plus className="w-5 h-5 text-[#4f8ef7]" />
                    </button>
                  </div>

                  {/* Settings quick access */}
                  <div className="absolute top-0 left-0 p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => { setEditingProduct(product); setActiveModal('edit-stock'); }}
                        className="p-1 hover:text-blue-400"
                      >
                        <Package className="w-3 h-3" />
                      </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
          
          <div className="mt-8">
            <button 
              onClick={() => {
                const hidden = products.filter(p => p.hidden);
                if (hidden.length === 0) return notify('لا توجد سلع مخفية', 'warning');
                setActiveModal('settings');
              }}
              className="text-sm text-slate-500 hover:text-slate-300 transition-colors underline"
            >
              إظهار/إدارة السلع المخفية ({products.filter(p => p.hidden).length})
            </button>
          </div>
        </div>

        {/* Right Column: Sidebar Summary */}
        <aside className="lg:col-span-4">
          <div className="sticky top-8 space-y-6">
            <div className="p-8 bg-brand-surface border border-[#2d313d] rounded-[2.5rem] shadow-2xl glass">
              <h2 className="flex items-center gap-3 mb-8 text-2xl font-black tracking-tight">
                <ShoppingCart className="w-8 h-8 text-brand-primary" /> سلة البيع
              </h2>

              <div className="space-y-5 mb-8">
                <div className="flex items-center justify-between p-6 bg-brand-bg/80 rounded-3xl border border-[#2d313d] group shadow-inner">
                  <span className="text-slate-400 font-bold">إجمالي المبيع</span>
                  <span className="text-3xl font-black font-mono text-white group-hover:text-brand-primary transition-colors">{currentSummary.totalSales.toLocaleString()}</span>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="p-5 bg-brand-bg/80 rounded-3xl border border-brand-primary/20 hover:border-brand-primary/40 transition-colors">
                    <span className="block mb-2 text-[10px] text-brand-primary uppercase tracking-[0.2em] font-black">رأس المال</span>
                    <span className="text-xl font-black font-mono text-blue-100">{currentSummary.totalCapital.toLocaleString()}</span>
                  </div>
                  <div className="p-5 bg-brand-bg/80 rounded-3xl border border-brand-success/20 hover:border-brand-success/40 transition-colors">
                    <span className="block mb-2 text-[10px] text-brand-success uppercase tracking-[0.2em] font-black">الربح الصافي</span>
                    <span className="text-xl font-black font-mono text-emerald-100">{currentSummary.totalProfit.toLocaleString()}</span>
                  </div>
                </div>

                {/* Refund Gap Box */}
                <div className={`p-6 rounded-3xl border transition-all duration-500 ${recoveryPool > 0 ? 'bg-brand-warning/10 border-brand-warning/40 animate-gold' : 'bg-brand-bg/80 border-[#2d313d]'}`}>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <span className="block text-[10px] font-black text-brand-warning uppercase tracking-[0.15em]">صندوق الاسترداد المالي</span>
                      <span className="text-2xl font-black font-mono text-brand-warning drop-shadow-[0_0_8px_rgba(245,158,11,0.3)]">{recoveryPool.toLocaleString()}</span>
                    </div>
                    {recoveryPool > 0 && (
                      <button 
                        onClick={refundPool}
                        className="px-4 py-2 text-xs font-black bg-brand-warning text-brand-bg rounded-xl hover:scale-105 active:scale-95 transition-all shadow-lg shadow-brand-warning/20"
                      >
                        استرداد ✓
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-brand-warning/70 leading-relaxed font-bold border-t border-brand-warning/10 pt-3 italic">
                    * مبلغ معلق من فروقات التقريب يُضاف لرأس المال يدوياً.
                  </p>
                </div>
              </div>

              {/* Selected Items List */}
              <div className="mb-8 overflow-hidden rounded-2xl border border-[#2d313d]">
                <div className="max-h-60 overflow-y-auto px-4 divide-y divide-slate-800">
                  {currentSummary.selectedItems.length === 0 ? (
                    <div className="py-8 text-center text-slate-500 text-sm">السلة فارغة حالياً</div>
                  ) : (
                    currentSummary.selectedItems.map(item => (
                      <div key={item.productId} className="py-3 flex justify-between items-center text-sm">
                        <div>
                          <p className="font-bold">{item.name}</p>
                          <p className="text-xs text-slate-400">{item.quantity} قطع × {item.sellPrice.toLocaleString()}</p>
                        </div>
                        <span className="font-bold text-slate-200">{(item.total).toLocaleString()}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-4 mt-8">
                <button 
                  disabled={currentSummary.selectedItems.length === 0}
                  onClick={confirmSale}
                  className="w-full py-5 text-xl font-black text-white transition-all bg-brand-primary rounded-[1.5rem] shadow-xl shadow-brand-primary/20 hover:bg-blue-500 hover:shadow-brand-primary/40 active:scale-[0.98] disabled:opacity-50 disabled:grayscale disabled:cursor-not-allowed group relative overflow-hidden"
                >
                  <span className="relative z-10 flex items-center justify-center gap-2">
                     <CheckCircle className="w-6 h-6" /> تأكيد وإتمام البيع
                  </span>
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000"></div>
                </button>
                <button 
                  onClick={() => setCart({})}
                  className="w-full py-4 text-sm font-black text-slate-500 transition-all hover:text-brand-danger hover:bg-brand-danger/5 rounded-2xl border border-transparent hover:border-brand-danger/20"
                >
                  تصفير السلة
                </button>
              </div>
            </div>

            {/* Quick Analytics Card */}
            <div className="p-6 bg-[#1a1c23] border border-[#2d313d] rounded-3xl">
               <h3 className="flex items-center gap-2 mb-4 text-sm font-bold text-slate-400">
                 <TrendingUp className="w-4 h-4" /> ملخص سريع
               </h3>
               <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-slate-400 text-right">أكثر سلعة مبيعاً:</span>
                    <span className="text-sm font-bold text-[#4f8ef7]">
                      {history.length > 0 
                        ? (function() {
                            const map: Record<string, number> = {};
                            history.filter(h => h.type === 'sale').forEach(s => s.items.forEach(i => map[i.name] = (map[i.name] || 0) + i.quantity));
                            const best = Object.entries(map).sort((a,b) => b[1] - a[1])[0];
                            return best ? best[0] : 'لا يوجد';
                          })()
                        : '---'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-slate-400">عدد العمليات اليوم:</span>
                    <span className="text-sm font-bold">
                      {history.filter(h => h.timestamp.startsWith(new Date().toISOString().split('T')[0])).length}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-slate-400">مقارنة بأمس:</span>
                    <span className={`text-xs font-bold px-2 py-1 rounded-full ${dailySummaries.length > 1 && dailySummaries[0].totalProfit >= dailySummaries[1].totalProfit ? 'bg-emerald-900/30 text-emerald-400' : 'bg-rose-900/30 text-rose-400'}`}>
                      {dailySummaries.length > 1 
                        ? (dailySummaries[0].totalProfit >= dailySummaries[1].totalProfit ? 'أفضل ↑' : 'أقل ↓')
                        : 'بانتظار البيانات'}
                    </span>
                  </div>
               </div>
               <button 
                  onClick={closeDay}
                  className="w-full mt-6 py-2 border border-[#4f8ef7]/30 text-[#4f8ef7] text-xs font-bold rounded-xl hover:bg-[#4f8ef7]/10"
               >
                 إغلاق اليوم واستخراج التقرير
               </button>
            </div>
          </div>
        </aside>
      </main>

      {/* --- Modals Component --- */}
      <AnimatePresence>
        {activeModal !== 'none' && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-overlay overflow-y-auto">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 30 }}
              className="relative w-full max-w-4xl p-8 bg-[#1a1c23] border border-[#2d313d] rounded-[2rem] shadow-2xl"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-2xl font-bold flex items-center gap-3">
                  {activeModal === 'history' && <><History className="w-8 h-8 text-[#4f8ef7]" /> سجل العمليات</>}
                  {activeModal === 'settings' && <><Settings className="w-8 h-8 text-[#4f8ef7]" /> الإعدادات العامة</>}
                  {activeModal === 'report' && <><CheckCircle className="w-8 h-8 text-emerald-400" /> تقرير نهاية اليوم</>}
                  {activeModal === 'add' && <><Plus className="w-8 h-8 text-blue-400" /> إضافة منتج جديد</>}
                  {activeModal === 'edit-stock' && <><Package className="w-8 h-8 text-blue-400" /> تعديل المخزون لـ {editingProduct?.name}</>}
                  {activeModal === 'edit-prices' && <><Tag className="w-8 h-8 text-orange-400" /> تعديل الأسعار</>}
                </h2>
                <button 
                  onClick={() => { setActiveModal('none'); setEditingProduct(null); }}
                  className="p-2 transition-all bg-[#0c0e14] border border-[#2d313d] rounded-full hover:rotate-90"
                >
                  <Plus className="w-6 h-6 rotate-45 text-slate-400" />
                </button>
              </div>

              {/* History Content */}
              {activeModal === 'history' && (
                <div className="space-y-6 max-h-[70vh] overflow-y-auto px-2">
                  {history.length === 0 ? (
                    <div className="py-20 text-center text-slate-500">لا يوجد سجل عمليات بعد</div>
                  ) : (
                    history.map(record => (
                      <div key={record.id} className={`p-4 rounded-2xl border ${record.type === 'refund' ? 'bg-orange-950/20 border-orange-900/40' : 'bg-[#0c0e14] border-[#2d313d]'}`}>
                         <div className="flex flex-col gap-2 mb-3 md:flex-row md:justify-between sm:items-center">
                            <div className="flex items-center gap-2">
                               <span className={`px-2 py-1 rounded text-[10px] font-bold ${record.type === 'refund' ? 'bg-orange-600 text-white' : 'bg-blue-600 text-white'}`}>
                                 {record.type === 'refund' ? 'استرداد' : 'عملية بيع'}
                               </span>
                               <span className="text-xs text-slate-500">{new Date(record.timestamp).toLocaleString('ar-EG')}</span>
                            </div>
                            <div className="font-mono text-sm">
                               {record.type === 'sale' ? (
                                 <span className="text-emerald-400">الربح: + {record.totalProfit.toLocaleString()}</span>
                               ) : (
                                 <span className="text-orange-400">قيمة المسترد: + {record.totalCapital.toLocaleString()}</span>
                               )}
                            </div>
                         </div>
                         {record.type === 'sale' && (
                           <div className="flex flex-wrap gap-2">
                              {record.items.map(item => (
                                <span key={item.productId} className="px-2 py-1 text-xs bg-slate-800 rounded border border-slate-700">
                                  {item.name} ({item.quantity})
                                </span>
                              ))}
                           </div>
                         )}
                      </div>
                    ))
                  )}
                  {history.length > 0 && (
                    <button 
                      onClick={() => { if(confirm('هل أنت متأكد من مسح كل السجل؟')) { setHistory([]); notify('تم مسح السجل'); } }}
                      className="w-full py-4 text-xs font-bold text-rose-500 hover:text-rose-400"
                    >
                      مسح سجل العمليات تماماً
                    </button>
                  )}
                </div>
              )}

              {/* Report Content */}
              {activeModal === 'report' && (
                <div id="print-report">
                  {dailySummaries.length > 0 ? (
                    <div className="space-y-8">
                       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                          <div className="p-4 bg-[#0c0e14] rounded-2xl border border-slate-800">
                            <span className="block mb-2 text-xs text-slate-400">إجمالي المبيعات</span>
                            <span className="text-2xl font-bold">{dailySummaries[0].totalRevenue.toLocaleString()}</span>
                          </div>
                          <div className="p-4 bg-[#0c0e14] rounded-2xl border border-emerald-900/30">
                            <span className="block mb-2 text-xs text-emerald-400">صافي الربح اليوم</span>
                            <span className="text-2xl font-bold text-emerald-100">{dailySummaries[0].totalProfit.toLocaleString()}</span>
                          </div>
                          <div className="p-4 bg-[#0c0e14] rounded-2xl border border-blue-900/30">
                            <span className="block mb-2 text-xs text-blue-400">رأس المال المسترد</span>
                            <span className="text-2xl font-bold text-blue-100">{dailySummaries[0].totalCapital.toLocaleString()}</span>
                          </div>
                          <div className="p-4 bg-[#0c0e14] rounded-2xl border border-orange-900/30">
                            <span className="block mb-2 text-xs text-orange-400">فروقات معلقة</span>
                            <span className="text-2xl font-bold text-orange-100">{dailySummaries[0].totalGap.toLocaleString()}</span>
                          </div>
                       </div>

                       <div className="p-6 bg-[#0c0e14] rounded-2xl border border-slate-800">
                          <h3 className="mb-4 font-bold text-slate-300">تفاصيل السلع المباعة اليوم:</h3>
                          <div className="space-y-2">
                             {Object.entries(dailySummaries[0].itemsSold).map(([name, qty]) => (
                               <div key={name} className="flex justify-between text-sm py-2 border-b border-slate-900">
                                  <span>{name}</span>
                                  <span className="font-bold">{qty} قطعة</span>
                               </div>
                             ))}
                             {Object.keys(dailySummaries[0].itemsSold).length === 0 && <p className="text-slate-500">لا توجد مبيعات مسجلة</p>}
                          </div>
                       </div>

                       <div className="flex flex-wrap gap-4 no-print">
                          <button 
                            onClick={() => window.print()}
                            className="flex items-center gap-2 px-6 py-3 bg-[#4f8ef7] rounded-xl font-bold"
                          >
                            <Printer className="w-5 h-5" /> طباعة التقرير
                          </button>
                          <button 
                            onClick={() => {
                              const summary = dailySummaries[0];
                              const text = `تقرير مبيعات يوم ${summary.date}\n------------------\nإجمالي المبيع: ${summary.totalRevenue}\nصافي الربح: ${summary.totalProfit}\nرأس المال: ${summary.totalCapital}\nالسلع: ${Object.entries(summary.itemsSold).map(([n, q]) => `${n}:${q}`).join(', ')}`;
                              navigator.clipboard.writeText(text);
                              notify('تم نسخ التقارير كمتن نصي');
                            }}
                            className="flex items-center gap-2 px-6 py-3 bg-emerald-600 rounded-xl font-bold"
                          >
                            <Share2 className="w-5 h-5" /> نسخ للواتساب
                          </button>
                       </div>
                    </div>
                  ) : (
                    <div className="py-20 text-center text-slate-500">لا يوجد تقارير يومية محفوظة</div>
                  )}
                </div>
              )}

              {/* Settings Content */}
              {activeModal === 'settings' && (
                <div className="space-y-10 max-h-[70vh] overflow-y-auto px-2">
                  <section>
                    <h3 className="mb-4 text-sm font-bold text-[#4f8ef7] border-b border-[#4f8ef7]/20 pb-2">البيانات والنسخ الاحتياطي</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <button onClick={exportData} className="flex items-center justify-center gap-3 p-4 bg-slate-800/50 border border-slate-700 rounded-2xl hover:bg-slate-800">
                        <Download className="w-6 h-6 text-blue-400" /> تصدير نسخة احتياطية
                      </button>
                      <label className="flex items-center justify-center gap-3 p-4 bg-slate-800/50 border border-slate-700 rounded-2xl hover:bg-slate-800 cursor-pointer">
                        <Upload className="w-6 h-6 text-emerald-400" /> استيراد نسخة احتياطية
                        <input type="file" onChange={importData} className="hidden" accept=".json" />
                      </label>
                    </div>
                  </section>

                  <section>
                    <h3 className="mb-4 text-sm font-bold text-[#4f8ef7] border-b border-[#4f8ef7]/20 pb-2">إدارة المنتجات</h3>
                    <div className="overflow-hidden rounded-2xl border border-slate-800">
                      <table className="w-full text-sm text-right">
                        <thead className="bg-[#0c0e14] text-slate-400">
                          <tr>
                            <th className="p-4">المنتج</th>
                            <th className="p-4">الشراء</th>
                            <th className="p-4">البيع</th>
                            <th className="p-4">المخزون</th>
                            <th className="p-4">الإجراءات</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                          {products.map(p => (
                            <tr key={p.id} className={p.hidden ? 'opacity-40 grayscale' : ''}>
                              <td className="p-4 font-bold">{p.name}</td>
                              <td className="p-4 font-mono">{p.buyPrice}</td>
                              <td className="p-4 font-mono text-emerald-400">{p.sellPrice}</td>
                              <td className="p-4 font-mono">{p.stock}</td>
                              <td className="p-4 flex gap-2">
                                <button onClick={() => {
                                  const newVal = prompt(`سعر شراء جديد لـ ${p.name}`, p.buyPrice.toString());
                                  if (newVal) {
                                    const newProds = [...products];
                                    newProds.find(x => x.id === p.id)!.buyPrice = parseInt(newVal);
                                    setProducts(newProds);
                                    notify('تم تحديث السعر');
                                  }
                                }} className="p-1 hover:text-blue-400"><TrendingUp size={14}/></button>
                                <button onClick={() => {
                                  const newProds = [...products];
                                  newProds.find(x => x.id === p.id)!.hidden = !p.hidden;
                                  setProducts(newProds);
                                  notify(p.hidden ? 'تم إظهار السلعة' : 'تم إخفاء السلعة');
                                }} className="p-1 hover:text-orange-400">
                                  {p.hidden ? <Eye size={14}/> : <EyeOff size={14}/>}
                                </button>
                                <button onClick={() => {
                                  if(confirm(`هل تريد حذف ${p.name} نهائياً؟`)) {
                                    setProducts(products.filter(x => x.id !== p.id));
                                    notify('تم حذف المنتج');
                                  }
                                }} className="p-1 hover:text-rose-400"><Trash2 size={14}/></button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  <section className="pb-10">
                    <h3 className="mb-4 text-sm font-bold text-rose-400 border-b border-rose-900/20 pb-2">الأمان</h3>
                    <button 
                      onClick={() => {
                        const next = prompt('أدخل كلمة المرور الجديدة');
                        if (next && next.length >= 4) {
                          setPassword(next);
                          notify('تم تغيير كلمة المرور');
                        }
                      }}
                      className="px-6 py-3 bg-rose-900/20 border border-rose-900/40 text-rose-400 rounded-xl text-sm font-bold"
                    >
                      تغيير كلمة مرور النظام
                    </button>
                  </section>
                </div>
              )}

              {/* Add New Product */}
              {activeModal === 'add' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-slate-400">اسم السلعة</label>
                      <input id="new-name" className="w-full bg-[#0c0e14] border border-[#2d313d] p-4 rounded-xl outline-none focus:border-[#4f8ef7]" type="text" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-slate-400">سعر الشراء</label>
                      <input id="new-buy" className="w-full bg-[#0c0e14] border border-[#2d313d] p-4 rounded-xl outline-none focus:border-[#4f8ef7]" type="number" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-slate-400">سعر البيع</label>
                      <input id="new-sell" className="w-full bg-[#0c0e14] border border-[#2d313d] p-4 rounded-xl outline-none focus:border-[#4f8ef7]" type="number" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-slate-400">المخزون الحالي</label>
                      <input id="new-stock" className="w-full bg-[#0c0e14] border border-[#2d313d] p-4 rounded-xl outline-none focus:border-[#4f8ef7]" type="number" />
                    </div>
                  </div>
                  <button 
                    onClick={() => {
                      const name = (document.getElementById('new-name') as HTMLInputElement).value;
                      const buy = parseInt((document.getElementById('new-buy') as HTMLInputElement).value);
                      const sell = parseInt((document.getElementById('new-sell') as HTMLInputElement).value);
                      const stock = parseInt((document.getElementById('new-stock') as HTMLInputElement).value);
                      
                      if(!name || isNaN(buy) || isNaN(sell) || isNaN(stock)) return notify('يرجى تعبئة كافة الحقول بدقة', 'warning');
                      
                      const newProd: Product = { id: Date.now().toString(), name, buyPrice: buy, sellPrice: sell, stock, hidden: false };
                      setProducts([...products, newProd]);
                      setActiveModal('none');
                      notify('تمت إضافة المنتج الجديد');
                    }}
                    className="w-full py-4 bg-[#4f8ef7] text-white font-bold rounded-2xl mt-4"
                  >
                    حفظ المنتج الجديد
                  </button>
                </div>
              )}

              {/* Edit Stock Modal */}
              {activeModal === 'edit-stock' && editingProduct && (
                <div className="space-y-6">
                    <p className="text-slate-400 mb-4 text-center">أدخل كمية المخزون الجديدة لمنتج <span className="text-white font-bold">{editingProduct.name}</span></p>
                    <input 
                      autoFocus
                      type="number"
                      defaultValue={editingProduct.stock}
                      id="edit-stock-input"
                      className="w-full bg-[#0c0e14] border border-[#2d313d] p-6 text-4xl text-center rounded-2xl outline-none focus:border-[#4f8ef7]"
                    />
                    <button 
                      onClick={() => {
                        const newVal = parseInt((document.getElementById('edit-stock-input') as HTMLInputElement).value);
                        if (isNaN(newVal)) return;
                        const newProds = products.map(p => p.id === editingProduct.id ? { ...p, stock: newVal } : p);
                        setProducts(newProds);
                        setActiveModal('none');
                        setEditingProduct(null);
                        notify('تم تحديث المخزون بنجاح');
                      }}
                      className="w-full py-4 bg-[#4f8ef7] text-white font-bold rounded-2xl"
                    >
                      تحديث المخزون
                    </button>
                </div>
              )}

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- Global Notifications --- */}
      <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-2 max-w-xs w-full pointer-events-none">
        <AnimatePresence>
          {notifications.map(n => (
            <motion.div 
              key={n.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className={`p-4 rounded-xl shadow-2xl pointer-events-auto flex items-center gap-3 ${n.type === 'warning' ? 'bg-rose-600' : 'bg-slate-800 border border-slate-700'}`}
            >
              {n.type === 'warning' ? <AlertTriangle className="w-5 h-5 shrink-0" /> : <CheckCircle className="w-5 h-5 shrink-0 text-[#4f8ef7]" />}
              <span className="text-sm font-bold text-white">{n.text}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* --- Hidden Printing Area --- */}
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #print-report, #print-report * { visibility: visible; }
          #print-report { position: absolute; left: 0; top: 0; width: 100%; }
          .no-print { display: none !important; }
        }
        input::-webkit-outer-spin-button, input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
      `}</style>
    </div>
  );
}

import React, { useState } from 'react';
import { Check, Shield, Zap, Cloud } from 'lucide-react';

export function SubscriptionManager() {
  const [plan, setPlan] = useState<'free' | 'basic' | 'pro'>('free');

  const plans = [
    { id: 'free', name: 'Free', price: '$0', features: ['Live view', '1-day event history'] },
    { id: 'basic', name: 'Basic', price: '$5/mo', features: ['Live view', '7-day event history', 'Cloud recording'] },
    { id: 'pro', name: 'Pro', price: '$15/mo', features: ['Live view', '30-day event history', 'Cloud recording', 'AI detection'] },
  ];

  return (
    <div className="p-6 bg-zinc-900 rounded-2xl border border-white/5">
      <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
        <Cloud className="text-emerald-500" /> Cloud Storage Plans
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {plans.map((p) => (
          <div 
            key={p.id} 
            className={`p-6 rounded-xl border ${plan === p.id ? 'border-emerald-500 bg-emerald-500/10' : 'border-white/10 bg-white/5'}`}
          >
            <h3 className="text-lg font-bold">{p.name}</h3>
            <p className="text-2xl font-bold my-2">{p.price}</p>
            <ul className="space-y-2 mb-6">
              {p.features.map(f => (
                <li key={f} className="flex items-center gap-2 text-sm text-zinc-400">
                  <Check className="w-4 h-4 text-emerald-500" /> {f}
                </li>
              ))}
            </ul>
            <button 
              onClick={() => setPlan(p.id as any)}
              className="w-full py-2 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
            >
              {plan === p.id ? 'Current Plan' : 'Select Plan'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

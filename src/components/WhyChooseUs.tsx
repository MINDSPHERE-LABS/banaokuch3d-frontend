import React from 'react';
import { Award, ShieldCheck, Sparkles, Truck, CheckCircle2 } from 'lucide-react';

const reasons = [
  {
    icon: Award,
    title: "Industrial-Grade PLA+ & PETG",
    description: "Precision 3D printed with high-density matte PLA+ and PETG filaments built to hold crisp geometry for years."
  },
  {
    icon: Sparkles,
    title: "Multi-Color Layered Precision",
    description: "Clean 0.12mm layer resolution with rich multi-color filament transitions and smooth matte surface finish."
  },
  {
    icon: ShieldCheck,
    title: "Ready to Mount or Display",
    description: "Each physical 3D logo ships ready for desk stand display or damage-free 3M wall mounting right out of the box."
  },
  {
    icon: Truck,
    title: "Shock-Proof Box Packaging",
    description: "Shipped in custom foam-lined rigid boxes so delicate logo edges arrive intact. Free replacement if transit-damaged."
  }
];

export const WhyChooseUs: React.FC = () => {
  return (
    <section className="py-12 sm:py-16 bg-gradient-to-b from-white via-zinc-50/60 to-white text-left select-none">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-14">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] sm:text-xs font-black tracking-widest uppercase bg-zinc-900 text-white shadow-xs mb-2.5">
            <CheckCircle2 size={13} className="text-emerald-400" />
            <span>THE BANAOKUCH3D PROMISE</span>
          </div>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-display font-black text-gray-950 tracking-tight uppercase">
            Engineered for Bold Spaces
          </h2>
          <p className="text-xs sm:text-sm text-gray-600 mt-2 font-medium max-w-lg mx-auto">
            Every physical 3D printed logo is layer-inspected, hand-finished, and packed securely for pan-India delivery.
          </p>
        </div>

        {/* 4 Feature Columns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {reasons.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div 
                key={idx} 
                className="group relative p-6 sm:p-7 rounded-2xl bg-white border border-gray-150 hover:border-black/30 hover:shadow-lg transition-all duration-300 flex flex-col items-start text-left"
              >
                <div className="w-11 h-11 rounded-xl bg-zinc-950 text-white flex items-center justify-center mb-4.5 group-hover:scale-105 transition-transform shadow-xs">
                  <Icon size={20} className="text-amber-300" />
                </div>
                <h3 className="text-sm sm:text-base font-display font-black text-gray-950 uppercase tracking-tight mb-2">
                  {item.title}
                </h3>
                <p className="text-xs text-gray-600 leading-relaxed font-normal">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
};

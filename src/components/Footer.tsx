import React, { useState } from 'react';
import { Mail, Facebook, Instagram, ChevronDown } from 'lucide-react';

interface FooterProps {
  onAboutClick?: () => void;
  onTermsClick?: () => void;
  onShippingClick?: () => void;
  onRefundClick?: () => void;
  onCancelOrderClick?: () => void;
  onPrivacyClick?: () => void;
  onOpenSplitNewArrivals?: () => void;
  onOpenSinglePosters?: () => void;
  onCategoryClick?: (category: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ 
  onAboutClick, 
  onTermsClick, 
  onShippingClick, 
  onRefundClick,
  onCancelOrderClick,
  onPrivacyClick,
  onOpenSplitNewArrivals,
  onOpenSinglePosters,
  onCategoryClick
}) => {
  const [usefulLinksOpen, setUsefulLinksOpen] = useState(false);
  const [mainMenuOpen, setMainMenuOpen] = useState(false);

  return (
    <footer className="w-full bg-[#111111] text-white text-xs select-none border-t border-zinc-900">
      {/* Main Footer Body */}
      <div className="max-w-7xl mx-auto px-6 py-10 md:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-12">
          
          {/* Column 1: DISCLAIMER & EMAIL & SOCIAL */}
          <div className="md:col-span-6 lg:col-span-6 flex flex-col gap-4 text-left border-b border-zinc-800/80 pb-6 md:border-none md:pb-0">
            <h3 className="text-[#e2b04c] text-sm md:text-base font-black uppercase tracking-wider">
              DISCLAIMER
            </h3>
            <p className="text-gray-300 text-xs sm:text-sm leading-relaxed max-w-lg font-normal">
              All 3D printed logos and emblems showcased on this website are crafted as custom physical decor and fan tributes unless indicated otherwise. For custom brand orders or inquiries, contact us.
            </p>

            <div className="flex flex-col gap-2 mt-1">
              <a 
                href="mailto:support@banaokuch3d.com" 
                className="flex items-center gap-2.5 text-gray-200 hover:text-[#e2b04c] transition-colors text-xs sm:text-sm font-semibold group"
              >
                <Mail size={15} className="text-[#e2b04c]" />
                <span className="underline underline-offset-2">support@banaokuch3d.com</span>
              </a>
            </div>

            {/* FOLLOW US ON */}
            <div className="mt-2 flex flex-col gap-3">
              <h4 className="text-[#e2b04c] text-xs font-black uppercase tracking-wider">
                FOLLOW US ON
              </h4>
              <div className="flex items-center gap-3">
                <a 
                  href="https://www.facebook.com/share/1GsYT8XcC6/?mibextid=wwXIfr" 
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  className="w-8.5 h-8.5 rounded-full bg-white text-black flex items-center justify-center hover:bg-[#e2b04c] transition-colors shadow-xs cursor-pointer"
                >
                  <Facebook size={16} fill="currentColor" />
                </a>
                <a 
                  href="https://www.instagram.com/banaokuch3d/" 
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="w-8.5 h-8.5 rounded-full bg-white text-black flex items-center justify-center hover:bg-[#e2b04c] transition-colors shadow-xs cursor-pointer"
                >
                  <Instagram size={16} />
                </a>
              </div>
            </div>
          </div>

          {/* Column 2: USEFUL LINKS (Collapsible Accordion on Mobile) */}
          <div className="md:col-span-3 lg:col-span-3 flex flex-col gap-3 text-left border-b border-zinc-800/80 pb-4 md:border-none md:pb-0">
            <button 
              type="button"
              onClick={() => setUsefulLinksOpen(!usefulLinksOpen)}
              className="flex items-center justify-between w-full text-left md:pointer-events-none cursor-pointer md:cursor-default"
            >
              <h3 className="text-[#e2b04c] text-sm md:text-base font-black uppercase tracking-wider">
                USEFUL LINKS
              </h3>
              <ChevronDown 
                size={18} 
                className={`text-[#e2b04c] transition-transform duration-300 md:hidden ${usefulLinksOpen ? 'rotate-180' : ''}`} 
              />
            </button>
            <ul className={`flex-col gap-2.5 text-xs sm:text-sm font-medium text-gray-300 transition-all ${usefulLinksOpen ? 'flex pt-1' : 'hidden md:flex'}`}>
              <li><button type="button" onClick={onAboutClick} className="hover:text-[#e2b04c] transition-colors bg-transparent border-0 p-0 text-left cursor-pointer font-medium">About Us</button></li>
              <li><button type="button" onClick={onTermsClick} className="hover:text-[#e2b04c] transition-colors bg-transparent border-0 p-0 text-left cursor-pointer font-medium">Terms Of Service</button></li>
              <li><button type="button" onClick={onShippingClick} className="hover:text-[#e2b04c] transition-colors bg-transparent border-0 p-0 text-left cursor-pointer font-medium">Shipping Policy</button></li>
              <li><button type="button" onClick={onRefundClick} className="hover:text-[#e2b04c] transition-colors bg-transparent border-0 p-0 text-left cursor-pointer font-medium">Refund Policy</button></li>
              <li><button type="button" onClick={onCancelOrderClick} className="hover:text-[#e2b04c] transition-colors bg-transparent border-0 p-0 text-left cursor-pointer font-medium">Cancel Order</button></li>
              <li><button type="button" onClick={onPrivacyClick} className="hover:text-[#e2b04c] transition-colors bg-transparent border-0 p-0 text-left cursor-pointer font-medium">Privacy Policy</button></li>
              <li><button type="button" onClick={onRefundClick} className="hover:text-[#e2b04c] transition-colors bg-transparent border-0 p-0 text-left cursor-pointer font-medium">Refund</button></li>
            </ul>
          </div>

          {/* Column 3: MAIN MENU (Collapsible Accordion on Mobile) */}
          <div className="md:col-span-3 lg:col-span-3 flex flex-col gap-3 text-left border-b border-zinc-800/80 pb-4 md:border-none md:pb-0">
            <button 
              type="button"
              onClick={() => setMainMenuOpen(!mainMenuOpen)}
              className="flex items-center justify-between w-full text-left md:pointer-events-none cursor-pointer md:cursor-default"
            >
              <h3 className="text-[#e2b04c] text-sm md:text-base font-black uppercase tracking-wider">
                MAIN MENU
              </h3>
              <ChevronDown 
                size={18} 
                className={`text-[#e2b04c] transition-transform duration-300 md:hidden ${mainMenuOpen ? 'rotate-180' : ''}`} 
              />
            </button>
            <ul className={`flex-col gap-2.5 text-xs sm:text-sm font-medium text-gray-300 transition-all ${mainMenuOpen ? 'flex pt-1' : 'hidden md:flex'}`}>
              <li><button type="button" onClick={onOpenSplitNewArrivals} className="hover:text-[#e2b04c] transition-colors bg-transparent border-0 p-0 text-left cursor-pointer font-medium">New Arrivals</button></li>
              <li><button type="button" onClick={onOpenSinglePosters} className="hover:text-[#e2b04c] transition-colors bg-transparent border-0 p-0 text-left cursor-pointer font-medium">All 3D Creations</button></li>
              <li><button type="button" onClick={() => onCategoryClick?.('Desk Stand 3D Logos')} className="hover:text-[#e2b04c] transition-colors bg-transparent border-0 p-0 text-left cursor-pointer font-medium">Desk & Signage</button></li>
              <li><button type="button" onClick={() => onCategoryClick?.('Custom 3D Prints')} className="hover:text-[#e2b04c] transition-colors bg-transparent border-0 p-0 text-left cursor-pointer font-medium">Custom 3D Prints</button></li>
              <li><button type="button" onClick={() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })} className="hover:text-[#e2b04c] transition-colors bg-transparent border-0 p-0 text-left cursor-pointer font-medium">Happy Customers</button></li>
              <li><a href="mailto:support@banaokuch3d.com" className="hover:text-[#e2b04c] transition-colors">Support</a></li>
            </ul>
          </div>

        </div>
      </div>

      {/* Sleek Dark Bottom Payment & Copyright Bar */}
      <div className="w-full bg-[#0a0a0b] py-5 px-4 border-t border-zinc-900 flex flex-col sm:flex-row items-center justify-between gap-4 max-w-7xl mx-auto">
        <span className="text-gray-400 text-[11px] font-medium tracking-wide">
          &copy; {new Date().getFullYear()} Banaokuch3D. All rights reserved.
        </span>

        {/* Payment Methods */}
        <div className="flex items-center gap-2.5 flex-wrap justify-center">
          {/* VISA */}
          <div className="bg-[#142680] text-white px-2.5 py-1 rounded text-[10px] font-black italic tracking-widest uppercase shadow-xs">
            VISA
          </div>
          {/* Mastercard */}
          <div className="bg-[#1e1e1e] text-white px-2.5 py-1 rounded text-[9px] font-bold flex items-center gap-1 shadow-xs border border-zinc-800">
            <span className="w-3 h-3 rounded-full bg-[#eb001b] inline-block -mr-2 opacity-90" />
            <span className="w-3 h-3 rounded-full bg-[#f79e1b] inline-block opacity-90" />
          </div>
          {/* AMEX */}
          <div className="bg-[#006fcf] text-white px-2.5 py-1 rounded text-[9px] font-black tracking-wider uppercase shadow-xs">
            AMEX
          </div>
          {/* Apple Pay */}
          <div className="bg-white text-black px-2.5 py-1 rounded text-[9px] font-black flex items-center gap-1 shadow-xs">
             Pay
          </div>
          {/* Google Pay */}
          <div className="bg-white text-gray-800 px-2.5 py-1 rounded text-[9px] font-bold flex items-center gap-1 shadow-xs">
            <span className="text-[#4285F4] font-black">G</span> Pay
          </div>
        </div>
      </div>
    </footer>
  );
};

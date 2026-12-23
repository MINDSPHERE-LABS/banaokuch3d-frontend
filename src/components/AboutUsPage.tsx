import React from 'react';
import { 
  ArrowLeft, Facebook, Instagram, MessageCircle, 
  Sparkles, ShieldCheck, Layers, PackageCheck, ArrowRight, Compass, Flame
} from 'lucide-react';

interface AboutUsPageProps {
  onNavigateHome: () => void;
  onExploreProducts: () => void;
}

export const AboutUsPage: React.FC<AboutUsPageProps> = ({ 
  onNavigateHome, 
  onExploreProducts 
}) => {
  return (
    <div className="min-h-screen bg-white text-gray-900 select-none flex flex-col">
      {/* 1. Sleek Navigation Header */}
      <div className="pt-4 pb-2 px-4 sm:px-6 max-w-5xl mx-auto w-full">
        <button
          onClick={onNavigateHome}
          className="inline-flex items-center gap-2 text-xs font-bold text-gray-800 hover:text-black bg-gray-100 hover:bg-gray-200 px-4 py-2 rounded-full transition-all cursor-pointer shadow-xs active:scale-95 border-0"
          style={{ border: 0 }}
        >
          <ArrowLeft size={14} className="stroke-[2.5]" />
          <span>Back to Home</span>
        </button>
      </div>

      {/* 2. Hero Section */}
      <section className="relative overflow-hidden bg-zinc-950 text-white py-16 sm:py-24 px-4 text-center mt-2 rounded-2xl max-w-5xl mx-auto w-full">
        {/* Subtle Dark Room Texture & Ambient Glow */}
        <div 
          className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-30 scale-105 transform transition-transform duration-1000"
          style={{ backgroundImage: `url('/hero-slide1.webp')` }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/85 via-zinc-950/80 to-zinc-950" />
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-96 bg-red-600/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-3xl mx-auto flex flex-col items-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 text-[11px] font-extrabold uppercase tracking-widest mb-4">
            <Compass size={13} className="text-red-400" />
            <span>The Banaokuch3D Story</span>
          </div>

          <h1 className="text-3xl sm:text-5xl md:text-6xl font-display font-black uppercase tracking-tight text-white mb-4 leading-tight">
            BRING ICONS INTO <br className="hidden sm:inline" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-500 via-amber-400 to-orange-400">
              THE PHYSICAL WORLD
            </span>
          </h1>

          <p className="text-xs sm:text-sm md:text-base text-gray-300 font-medium max-w-2xl leading-relaxed">
            Where anime worlds, gaming desk setups, collector editions, and ambient light lamps meet precision 3D fabrication.
          </p>
        </div>
      </section>

      {/* 3. The Origin Story & Philosophy */}
      <main className="flex-1 py-14 sm:py-20 px-5 sm:px-8 max-w-4xl mx-auto text-left">
        {/* Origin Chapter */}
        <div className="mb-14">
          <span className="text-xs font-black uppercase tracking-widest text-red-600 block mb-2">
            01 / The Genesis
          </span>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-display font-black text-gray-900 tracking-tight mb-6">
            We Wanted Real 3D Depth, Not Flat Stickers and Flimsy Plastics.
          </h2>
          <div className="space-y-5 text-sm sm:text-base text-gray-600 leading-relaxed font-normal">
            <p>
              Your desk and room reflect what drives you. Whether you are grinding late-night builds, setting up a clean gaming rig, collecting anime pieces, or adding warm glow with an ambient lamp box, the objects around you set the mood.
            </p>
            <p>
              Yet for years, finding bold 3D-printed logos, desk emblems, and custom light boxes online meant settling for rough layer lines, hollow fragile shells, or bland flat cutouts that lacked real presence.
            </p>
            <p>
              <strong className="text-gray-900 font-semibold">Banaokuch3D was built to change that.</strong> Rooted in the idea of <em>&ldquo;Banao Kuch 3D&rdquo;</em>—making ideas tangible—we design and fabricate solid, tactile 3D logos, anime collectibles, and ambient light lamps engineered to feel substantial the moment you pick them up.
            </p>
          </div>
        </div>

        {/* The Engineering Chapter */}
        <div className="mb-14 p-6 sm:p-8 bg-zinc-50 rounded-2xl border-0" style={{ border: 0 }}>
          <span className="text-xs font-black uppercase tracking-widest text-amber-600 block mb-2">
            02 / The Banaokuch3D Craft Standard
          </span>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-display font-black text-gray-900 tracking-tight mb-4">
            Industrial Precision in Every Printed Layer.
          </h2>
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed mb-6">
            We don&apos;t drop-ship cheap novelties. Every piece in our studio is sliced in-house, multi-color calibrated, and inspected by hand before dispatch:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white p-4 rounded-xl shadow-xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-900 flex items-center gap-1.5 mb-1">
                <span className="w-2 h-2 rounded-full bg-red-500" />
                Matte PLA+ &amp; Engineering PETG
              </h3>
              <p className="text-xs text-gray-500 leading-relaxed">
                Rigid, durable filament blends with a sleek matte texture that holds sharp geometry without warping.
              </p>
            </div>

            <div className="bg-white p-4 rounded-xl shadow-xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-900 flex items-center gap-1.5 mb-1">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                0.12mm High-Detail Extrusion
              </h3>
              <p className="text-xs text-gray-500 leading-relaxed">
                Fine layer tolerances for crisp lettering, smooth top surfaces, and vibrant glare-free contrast under RGB lighting.
              </p>
            </div>

            <div className="bg-white p-4 rounded-xl shadow-xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-900 flex items-center gap-1.5 mb-1">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                Light Lamps, Desk &amp; Edition Builds
              </h3>
              <p className="text-xs text-gray-500 leading-relaxed">
                From glowing ambient Light Lamps and Anime collectibles to Special Edition desk plaques engineered for clean display.
              </p>
            </div>

            <div className="bg-white p-4 rounded-xl shadow-xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-900 flex items-center gap-1.5 mb-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Foam-Cushioned Armor Boxes
              </h3>
              <p className="text-xs text-gray-500 leading-relaxed">
                Shipped in custom shock-absorbing rigid boxes so every corner, stand, and 3D emblem arrives safely.
              </p>
            </div>
          </div>
        </div>

        {/* 4. Core Brand Highlights Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-left mb-14">
          <div className="p-4 rounded-xl bg-gray-50 border-0 flex flex-col gap-2" style={{ border: 0 }}>
            <div className="w-8 h-8 rounded-lg bg-red-100 text-red-600 flex items-center justify-center">
              <Sparkles size={16} />
            </div>
            <h3 className="font-bold text-xs uppercase tracking-wide text-gray-900">Multi-Color 3D</h3>
            <p className="text-xs text-gray-500 leading-normal">
              True filament-fused color depth with rich contrast that never peels or fades like stickers.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-gray-50 border-0 flex flex-col gap-2" style={{ border: 0 }}>
            <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
              <ShieldCheck size={16} />
            </div>
            <h3 className="font-bold text-xs uppercase tracking-wide text-gray-900">0.12mm Precision</h3>
            <p className="text-xs text-gray-500 leading-normal">
              Tactile Matte PLA+ &amp; PETG finish engineered for crisp edges and everyday durability.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-gray-50 border-0 flex flex-col gap-2" style={{ border: 0 }}>
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              <Layers size={16} />
            </div>
            <h3 className="font-bold text-xs uppercase tracking-wide text-gray-900">Lamps &amp; Editions</h3>
            <p className="text-xs text-gray-500 leading-normal">
              Signature Light Lamps, Anime series, and Special Edition collectibles crafted for modern setups.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-gray-50 border-0 flex flex-col gap-2" style={{ border: 0 }}>
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <PackageCheck size={16} />
            </div>
            <h3 className="font-bold text-xs uppercase tracking-wide text-gray-900">Zero Damage</h3>
            <p className="text-xs text-gray-500 leading-normal">
              Multi-layer foam-lined packaging backed by our quick replacement guarantee.
            </p>
          </div>
        </div>

        {/* 5. Manifesto Quote Banner */}
        <div className="text-center p-8 sm:p-10 bg-black text-white rounded-2xl mb-14">
          <Flame size={24} className="text-amber-400 mx-auto mb-3" />
          <blockquote className="font-display font-black text-lg sm:text-2xl uppercase tracking-tight max-w-xl mx-auto leading-snug">
            &ldquo;No flat cutouts. No hollow plastic. Just solid, dimensional 3D craft built for your desk and space.&rdquo;
          </blockquote>
          <span className="text-xs text-gray-400 font-bold uppercase tracking-widest mt-3 block">
            — The Banaokuch3D Manifesto
          </span>
        </div>

        {/* 6. Social Connect & Direct Contact */}
        <div className="text-center mb-12">
          <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-4">
            Connect With Our Community
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <a
              href="https://www.instagram.com/banaokuch3d/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Follow Banaokuch3D on Instagram"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500 hover:from-purple-700 hover:via-pink-700 hover:to-amber-600 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-md hover:shadow-lg hover:scale-105 cursor-pointer"
            >
              <Instagram size={16} />
              <span>Follow @banaokuch3d</span>
            </a>

            <div className="flex items-center gap-3">
              <a
                href="https://www.facebook.com/share/1GsYT8XcC6/?mibextid=wwXIfr"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="w-10 h-10 rounded-full bg-black text-white flex items-center justify-center hover:bg-blue-600 transition-all duration-200 shadow-sm hover:scale-105 cursor-pointer"
              >
                <Facebook size={18} fill="currentColor" />
              </a>
              <a
                href="https://wa.me/919999999999?text=Hi%20Banaokuch3D%20Team!%20I%20love%20your%203D printed logos."
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="w-10 h-10 rounded-full bg-black text-white flex items-center justify-center hover:bg-emerald-600 transition-all duration-200 shadow-sm hover:scale-105 cursor-pointer"
              >
                <MessageCircle size={18} />
              </a>
            </div>
          </div>
        </div>

        {/* 7. Call to Action Button */}
        <div className="text-center">
          <button
            onClick={onExploreProducts}
            className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-black hover:bg-zinc-800 text-white text-xs sm:text-sm font-bold uppercase tracking-wider rounded-xl transition-all shadow-md hover:shadow-lg hover:-translate-y-0.5 cursor-pointer border-0"
            style={{ border: 0 }}
          >
            <span>Explore The Collection</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </main>
    </div>
  );
};

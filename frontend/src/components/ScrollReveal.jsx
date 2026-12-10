import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import LeafCanvas from './LeafCanvas.jsx';

gsap.registerPlugin(ScrollTrigger);

export default function ScrollReveal({ sections, videoSrc }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    const ctx = gsap.context(() => {
      const slides = gsap.utils.toArray('.ag-hero-slide');
      const dots = gsap.utils.toArray('.ag-hero-dot');
      const scanner = document.querySelector('#scanner');
      if (!slides.length) return;

      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: container,
          start: 'top top',
          end: '+=650%',
          pin: true,
          scrub: 0.5,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      });

      const slideDuration = 2;
      slides.forEach((slide, index) => {
        const start = index * slideDuration;
        const greenLayers = slide.querySelectorAll('.ag-green-layer');
        const glows = slide.querySelectorAll('.ag-sweep-glow');
        if (index > 0) {
          timeline.fromTo(slide, { autoAlpha: 0, y: 28, display: 'none' },
            { autoAlpha: 1, y: 0, display: 'block', duration: 0.45 }, start);
        }
        greenLayers.forEach((layer, lineIndex) => {
          timeline.fromTo(layer, { clipPath: 'inset(0 100% 0 0)' },
            { clipPath: 'inset(0 0% 0 0)', duration: 1, ease: 'none' }, start + 0.25 + lineIndex * 0.2);
        });
        glows.forEach((glow, lineIndex) => {
          const parent = glow.parentElement;
          timeline.fromTo(glow, { x: -80, opacity: 0 },
            { x: () => parent?.offsetWidth || 320, opacity: 0.9, duration: 1, ease: 'none' }, start + 0.25 + lineIndex * 0.2);
        });
        dots.forEach((dot, dotIndex) => {
          timeline.to(dot, { backgroundColor: dotIndex === index ? '#B6FF2A' : 'rgba(255,255,255,0.22)', scale: dotIndex === index ? 1.45 : 1, duration: 0.25 }, start);
        });
        if (index < slides.length - 1) {
          timeline.to(slide, { autoAlpha: 0, y: -25, display: 'none', duration: 0.45 }, start + slideDuration - 0.35);
        }
      });
      if (scanner) {
        timeline.fromTo(scanner, { yPercent: 12 }, { yPercent: 0, duration: 1.5, ease: 'none' }, slides.length * slideDuration);
      }
    }, container);
    return () => ctx.revert();
  }, [sections]);

  return (
    <section ref={containerRef} className="ag-hero" id="home">
      <div className="ag-hero-video-wrap">
        <video className="ag-hero-video" autoPlay muted loop playsInline preload="auto" src={videoSrc} />
        <div className="ag-hero-overlay" />
      </div>
      <nav className="navbar ag-navbar">
        <a href="#home" className="brand">AgriGuard <span>AI</span></a>
        <div className="nav-links">
          <a href="#home">Home</a><a href="#scanner">Scan a Leaf</a><a href="#technology">Technology</a><a href="#dataset">Dataset</a>
          <div className="online-status"><span className="status-dot" />AI SYSTEM ONLINE</div>
        </div>
      </nav>
      <div className="ag-hero-inner">
        <div className="ag-copy-column">
          {sections.map((section, index) => (
            <article className="ag-hero-slide" key={section.number} style={{ display: index === 0 ? 'block' : 'none', opacity: index === 0 ? 1 : 0 }}>
              <div className="ag-eyebrow"><span />{section.number} / INTELLIGENCE FOR PLANT HEALTH</div>
              <div className="ag-headlines">
                {section.lines.map((line, lineIndex) => (
                  <div className="ag-reveal-line" key={`${section.number}-${lineIndex}`}>
                    <h1 className="ag-gray-layer">{line}</h1>
                    <h1 className="ag-green-layer">{line}</h1>
                    <i className="ag-sweep-glow" />
                  </div>
                ))}
              </div>
              <div className="ag-subcopy-wrap">
                <p className="ag-gray-subcopy">{section.subcopy}</p>
                <p className="ag-green-subcopy">{section.subcopy}</p>
                <i className="ag-sweep-glow" />
              </div>
              <div className="ag-dots">{sections.map((_, dotIndex) => <span key={dotIndex} className="ag-hero-dot" />)}</div>
              {index === 0 && <a className="start-button ag-start" href="#scanner">Start scanning <span>↗</span></a>}
            </article>
          ))}
        </div>
        <div className="ag-leaf-column"><LeafCanvas /></div>
      </div>
      <div className="ag-hero-bottom"><span>SMART AGRICULTURE · POWERED BY AI</span><span>SCROLL TO EXPLORE ↓</span></div>
      <div className="ag-hero-progress"><span /></div>
    </section>
  );
}

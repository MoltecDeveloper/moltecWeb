import React, { useState, useEffect } from "react";
import "./navbar.css";

const Navbar = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  // Cerrar menú cuando se hace clic en un enlace
  const handleLinkClick = () => {
    setIsMenuOpen(false);
  };

  // Detectar scroll para efecto visual en navbar
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Cerrar menú con ESC y prevenir scroll
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };

    if (isMenuOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isMenuOpen]);

  // Cerrar menú al redimensionar ventana
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 900 && isMenuOpen) {
        setIsMenuOpen(false);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isMenuOpen]);

  const scrollToTop = (e) => {
    e.preventDefault();
    setIsMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <header className={`navbar ${isScrolled ? 'scrolled' : ''}`}>
        <a href="#top" className="logo-link" onClick={scrollToTop} aria-label="Ir al inicio de MOLTEC S.A.">
          <img className="logo" src="/LogoMoltecV2.png" alt="Logo Constructora MOLTEC S.A." />
        </a>
        
        <nav aria-label="Navegación principal">
          <ul className={`nav__links ${isMenuOpen ? 'nav__links--active' : ''}`}>
            <li>
              <a href="#quienes" onClick={handleLinkClick}>¿QUIÉNES SOMOS?</a>
            </li>
            <li>
              <a href="#servicios" onClick={handleLinkClick}>SERVICIOS</a>
            </li>
            <li>
              <a href="#proyectos" onClick={handleLinkClick}>PROYECTOS</a>
            </li>
            <li>
              <a href="#ubi" onClick={handleLinkClick}>UBICACIÓN</a>
            </li>
            <li>
              <a href="#contacto" onClick={handleLinkClick}>CONTÁCTENOS</a>
            </li>
          </ul>
        </nav>

        {/* Botón hamburguesa - visible en tablet/móvil */}
        <button
          type="button"
          className={`hamburger ${isMenuOpen ? 'hamburger--active' : ''}`}
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          aria-label={isMenuOpen ? "Cerrar menú de navegación" : "Abrir menú de navegación"}
          aria-expanded={isMenuOpen}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>
      </header>

      {/* Overlay para cerrar menú en móvil */}
      {isMenuOpen && (
        <div 
          className="mobile-overlay"
          onClick={() => setIsMenuOpen(false)}
        />
      )}
    </>
  );
};

export default Navbar;
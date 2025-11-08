import BolsasSection from "@/components/BolsasSection";
import ScrollReveal from "@/components/ScrollReveal";

export default function Home() {
  return (
    <div className="min-h-screen">
      <main className="pt-28 pb-12">
        <ScrollReveal />
        <section className="hero section" role="region" aria-labelledby="hero-title">
          <div className="container reveal" data-reveal>
            <div className="hero-grid">
              <div className="hero-copy">
                <h2 className="title-white display-hero" aria-label="Ambiente de inovação">{"Ambiente de inova\u00e7\u00e3o"}</h2>
                <h1 id="hero-title" className="gradient-hero gradient-hero-strong display-hero glow-hero floaty">OURO HUB</h1>
                <p className="lead-white mt-4">O Ouro Hub é um espaço que estimula a criatividade, a pesquisa e o empreendedorismo, promovendo a integração entre alunos, professores e empresas para desenvolver soluções que gerem impacto social e tecnológico.</p>
                <div className="mt-8 cta">
                  <a href="#bolsas" className="btn btn-white pulse-glow-acc-2">
                    Explorar Editais <span className="arrow">&rarr;</span>
                  </a>
                </div>
              </div>
              <div className="hero-media">
                <div className="img-placeholder" aria-hidden="true" />
              </div>
            </div>
          </div>
        </section>

        <div className="container mt-10 reveal" data-reveal>
          <BolsasSection />
        </div>
      </main>
      <footer className="footer">
        <div className="container center py-8">
          <p className="sub">© Ouro Hub — IFMG • Campus Ouro Branco</p>
        </div>
      </footer>
    </div>
  );
}




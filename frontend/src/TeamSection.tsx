import { Code2, Goal, Users } from 'lucide-react';
import './team-section.css';

export function TeamSection({ language = 'es' }: { language?: 'es' | 'en' }) {
  const english = language === 'en';
  return <section className="team-section cp-wrap cp-section" id={english ? 'team' : 'equipo'} aria-labelledby={english ? 'team-title' : 'equipo-title'}>
    <div className="team-heading"><div className="cp-eyebrow"><span/> {english ? 'PROJECT & PEOPLE' : 'PROYECTO Y EQUIPO'}</div><h2 id={english ? 'team-title' : 'equipo-title'}>{english ? <>A practical goal.<br/><em>Built in the open.</em></> : <>Un objetivo concreto.<br/><em>Construido a la vista.</em></>}</h2></div>
    <div className="team-cards">
      <article><span className="team-icon"><Goal size={20}/></span><h3>{english ? 'Our objective' : 'Nuestro objetivo'}</h3><p>{english ? 'Simplify the preparation and review of multi-recipient payments on Stellar while keeping transaction signing under each user’s control.' : 'Simplificar la preparación y revisión de pagos múltiples sobre Stellar, manteniendo la firma bajo el control de cada usuario.'}</p></article>
      <article><span className="team-icon"><Code2 size={20}/></span><h3>{english ? 'What we are building' : 'Qué estamos construyendo'}</h3><p>{english ? 'An in-progress Stellar payments interface with batch preparation, recipient checks, read-only evidence tools, and wallet approval flows.' : 'Una interfaz de pagos en desarrollo con preparación de lotes, comprobaciones de destinatarios, herramientas de evidencia de solo lectura y aprobación desde la wallet.'}</p></article>
      <article><span className="team-icon"><Users size={20}/></span><h3>{english ? 'Team' : 'Equipo'}</h3><p>{english ? 'BalsePay Protocol. Personal names and biographies are not published here; no individual profile is being inferred or invented.' : 'BalsePay Protocol. En esta versión no publicamos nombres ni biografías personales; no atribuimos perfiles que no fueron proporcionados.'}</p></article>
    </div>
  </section>;
}

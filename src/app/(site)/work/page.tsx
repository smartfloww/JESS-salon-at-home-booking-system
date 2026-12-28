import { BookingBand, PageIntro } from '@/components/site/ui';

const workItems = [
  { file: 'work-1.png', label: 'Smooth, luminous lengths', kind: 'Hair straightening' },
  { file: 'work-2.png', label: 'Sleek and polished', kind: 'Hair rebonding' },
  { file: 'work-3.png', label: 'A fresh cut, made personal', kind: 'Men’s haircut' },
  { file: 'work-4.png', label: 'Thoughtful care at home', kind: 'Senior haircut' },
  { file: 'work-5.png', label: 'Soft golden dimension', kind: 'Color and treatment' },
  { file: 'work-6.png', label: 'Clean lines, confident finish', kind: 'Men’s haircut' },
  ...Array.from({ length: 18 }, (_, index) => ({
    file: `${index + 1}.jpg`,
    label: 'Beautifully finished',
    kind: 'Salon work',
  })),
];

export default function WorkPage() {
  return (
    <main className="page-main work-page">
      <PageIntro
        eyebrow="JESS SALON AT HOME"
        title={<>Our work, <em>made personal.</em></>}
        text="A selection of real cuts, color, and hair finishes from appointments with our clients. Every look is shaped around the person wearing it."
      />
      <section className="work-gallery-section" aria-label="JESS Salon at Home client work">
        <div className="work-gallery-intro section-shell">
          <div>
            <p className="eyebrow">A CLOSER LOOK</p>
            <h2>Made for <em>you.</em></h2>
          </div>
          <p>Personal services. Beautifully finished, in the comfort of home.</p>
        </div>
        <div className="work-gallery section-shell">
          {workItems.map((item, index) => (
            <figure className={`work-item work-item-${index + 1}`} key={item.file}>
              <div className="work-photo">
                <img src={`/imgs/work/${item.file}`} alt={`${item.kind}: ${item.label}`} loading="lazy" />
                <span className="work-count">{String(index + 1).padStart(2, '0')}</span>
              </div>
              <figcaption>
                <span>{item.label}</span>
                <small>{item.kind}</small>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
      <p className="work-note">Real appointments, thoughtfully finished at home.</p>
      <BookingBand />
    </main>
  );
}

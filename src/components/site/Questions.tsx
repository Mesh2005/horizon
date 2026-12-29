import Heading from './Heading';

const ASKED = [
  ['How do I know the deed is clear?', 'Our Head of Legal has more than 35 years of experience in real estate. The deed is checked before we take you to see the land, and we explain what we found.'],
  ['What happens when I want to sell my land?', 'Send us the place, the size and your price. We visit, take photos, check the deed, advertise it and stay with you until the deed is transferred.'],
  ['Can you find land that is not on this page?', 'Yes. We keep more land in our inventory than we show here. Tell us your budget, the size in perches and the area, and we compare them with the whole list.'],
  ['Which areas do you cover?', 'Kurunegala and the main roads around it: Kandy Road, Colombo Road, Negombo Road, Puttalam Road and Dambulla Road.'],
];

/** Common questions, opened one at a time. */
export default function Questions() {
  return (
    <section className="asked">
      <div className="wrap asked-grid">
        <div className="section-head"><Heading>Before you buy or sell</Heading><p>Short answers to what people ask us most.</p></div>
        <div>{ASKED.map(([q, a], i) => <details key={q} name="asked" open={i === 0}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </div>
    </section>
  );
}

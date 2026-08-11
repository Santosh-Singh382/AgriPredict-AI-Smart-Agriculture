import Hero from '../components/home/Hero.jsx';
import FeaturesSection from '../components/home/FeaturesSection.jsx';
import HowItWorks from '../components/home/HowItWorks.jsx';
import Benefits from '../components/home/Benefits.jsx';
import Testimonials from '../components/home/Testimonials.jsx';
import CTA from '../components/home/CTA.jsx';

export default function Home() {
  return (
    <>
      <Hero />
      <FeaturesSection />
      <HowItWorks />
      <Benefits />
      <Testimonials />
      <CTA />
    </>
  );
}

import { MessageCircle, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useScrollAnimation } from '@/hooks/useScrollAnimation';

const PricingSection = () => {
  const { ref, isVisible } = useScrollAnimation();

  return (
    <section ref={ref} id="planos" className="py-20 px-4 overflow-hidden">
      <div className={`container mx-auto max-w-4xl text-center transition-all duration-700 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
        <Badge className="mb-4 bg-primary/10 text-primary border-primary/20">Aquisição por contato</Badge>
        <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
          Converse com nossa equipe comercial
        </h2>
        <p className="text-lg text-muted-foreground mb-8">
          Conheça as opções de contratação e receba uma proposta para sua empresa ou gestora SST.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button size="lg" asChild>
            <a href="https://wa.me/5527998443852?text=Ol%C3%A1!%20Quero%20conhecer%20as%20condi%C3%A7%C3%B5es%20de%20aquisi%C3%A7%C3%A3o%20do%20Sr.SMS." target="_blank" rel="noopener noreferrer">
              <MessageCircle className="w-4 h-4 mr-2" /> Falar com a equipe comercial
            </a>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <a href="mailto:sr.smsapp@gmail.com">
              <Mail className="w-4 h-4 mr-2" /> sr.smsapp@gmail.com
            </a>
          </Button>
        </div>
        <p className="text-sm text-muted-foreground mt-5">WhatsApp: +55 27 99844-3852</p>
      </div>
    </section>
  );
};

export default PricingSection;

'use client';

import Link from 'next/link';
import { Mail, Shield, Clock, Zap, ArrowRight, CheckCircle } from 'lucide-react';

export default function LandingPage() {
  const features = [
    { icon: Mail, title: 'Automatyczna obsługa e-maili', desc: 'Podłącz skrzynkę Gmail/Outlook - system sam pobiera, analizuje i kategoryzuje wiadomości.' },
    { icon: Shield, title: 'Bezpieczeństwo na poziomie bankowym', desc: 'Szyfrowane tokeny OAuth, izolacja danych multi-tenant, zero dostępu do promptów systemowych.' },
    { icon: Zap, title: 'Ekstrakcja danych przez AI', desc: 'Wyciąga kwoty, numery faktur, dane kontrahentów, terminy - gotowe do eksportu do ERP/CRM.' },
    { icon: Clock, title: 'Human-in-the-loop', desc: 'Każda akcja wymaga Twojej akceptacji. Edytuj szkice odpowiedzi przed wysłaniem.' },
  ];

  const plans = [
    { name: 'Starter', price: '99', period: 'mies', features: ['Do 500 maili/mies', '1 skrzynka e-mail', 'Podstawowa ekstrakcja', 'Email support'], cta: 'Rozpocznij trial' },
    { name: 'Pro', price: '299', period: 'mies', features: ['Do 5000 maili/mies', '5 skrzynek e-mail', 'Zaawansowane reguły', 'Priorytetowe wsparcie', 'Webhooki'], cta: 'Wybierz Pro', popular: true },
    { name: 'Enterprise', price: '799', period: 'mies', features: ['Nieograniczona ilość', 'Nielimitowane skrzynki', 'Własne modele AI', 'Dedykowany opiekun', 'SLA 99.9%'], cta: 'Kontakt handlowy' },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-50 to-white py-20 lg:py-32">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 bg-primary-50 text-primary-700 px-3 py-1 rounded-full text-sm font-medium mb-6">
              <Zap className="w-4 h-4" />
              Nowość: Automatyzacja back-office AI
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-slate-900 tracking-tight mb-6">
              Automatyzuj <span className="text-primary-600">back-office</span> w 15 minut
            </h1>
            <p className="text-lg sm:text-xl text-slate-600 mb-10 max-w-2xl mx-auto">
              Podłącz firmową skrzynkę e-mail. AI pobierze, skategoryzuje i wyciągnie dane z faktur, 
              zapytań ofertowych i zamówień. Ty tylko zatwierdzasz gotowe szkice odpowiedzi.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link 
                href="/register" 
                className="w-full sm:w-auto bg-primary-600 text-white px-8 py-4 rounded-lg font-semibold text-lg hover:bg-primary-700 transition-colors flex items-center justify-center gap-2"
              >
                Zacznij za darmo (14 dni trial)
                <ArrowRight className="w-5 h-5" />
              </Link>
              <Link 
                href="#demo" 
                className="w-full sm:w-auto bg-white text-slate-700 px-8 py-4 rounded-lg font-semibold text-lg border border-slate-300 hover:bg-slate-50 transition-colors"
              >
                Zobacz demo
              </Link>
            </div>
            <p className="mt-6 text-sm text-slate-500">Brak karty kredytowej • Anuluj w każdej chwili • RGOD compliant</p>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 lg:py-28 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">Dlaczego firmy wybierają Vero?</h2>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">Pełna automatyzacja procesów pocztowych bez ryzyka i bez kodowania.</p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, i) => (
              <div key={i} className="p-6 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors">
                <div className="w-12 h-12 bg-primary-100 text-primary-600 rounded-lg flex items-center justify-center mb-4">
                  <feature.icon className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 mb-2">{feature.title}</h3>
                <p className="text-slate-600">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="demo" className="py-20 lg:py-28 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">Jak to działa w 3 krokach</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="relative">
              <div className="absolute left-1/2 top-0 -translate-x-1/2 w-12 h-12 bg-primary-600 text-white rounded-full flex items-center justify-center text-2xl font-bold z-10">1</div>
              <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200 pt-14">
                <h3 className="text-xl font-semibold text-slate-900 mb-3">Podłącz skrzynkę</h3>
                <p className="text-slate-600">Zaloguj się przez OAuth (Gmail/Microsoft 365) lub podaj dane IMAP. Tokeny są szyfrowane.</p>
              </div>
            </div>
            <div className="relative">
              <div className="absolute left-1/2 top-0 -translate-x-1/2 w-12 h-12 bg-primary-600 text-white rounded-full flex items-center justify-center text-2xl font-bold z-10">2</div>
              <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200 pt-14">
                <h3 className="text-xl font-semibold text-slate-900 mb-3">AI przetwarza maile</h3>
                <p className="text-slate-600">System co 5 minut sprawdza nowe wiadomości, kategoryzuje je i wyciąga dane strukturalne.</p>
              </div>
            </div>
            <div className="relative">
              <div className="absolute left-1/2 top-0 -translate-x-1/2 w-12 h-12 bg-primary-600 text-white rounded-full flex items-center justify-center text-2xl font-bold z-10">3</div>
              <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200 pt-14">
                <h3 className="text-xl font-semibold text-slate-900 mb-3">Ty zatwierdzasz</h3>
                <p className="text-slate-600">Otrzymujesz kolejkę zadań do akceptacji. Edytuj odpowiedzi, eksportuj dane, śledź statystyki.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="py-20 lg:py-28 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">Proste, przejrzyste ceny</h2>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">Wszystkie plany zawierają 14-dniowy darmowy trial. Anuluj w każdej chwili.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {plans.map((plan, i) => (
              <div 
                key={i} 
                className={`relative p-8 rounded-2xl border ${
                  plan.popular 
                    ? 'border-primary-500 bg-primary-50 shadow-lg shadow-primary-100/50' 
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary-600 text-white px-3 py-1 rounded-full text-sm font-medium">
                    Najpopularniejszy
                  </div>
                )}
                <h3 className="text-xl font-semibold text-slate-900 mb-2">{plan.name}</h3>
                <div className="mb-6">
                  <span className="text-4xl font-bold text-slate-900">{plan.price}</span>
                  <span className="text-slate-500">/{plan.period}</span>
                </div>
                <ul className="space-y-3 mb-8">
                  {plan.features.map((feature, j) => (
                    <li key={j} className="flex items-center gap-3 text-slate-600">
                      <CheckCircle className="w-5 h-5 text-primary-600 flex-shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Link 
                  href="/register" 
                  className={`w-full py-3 px-4 rounded-lg font-semibold text-center transition-colors ${
                    plan.popular
                      ? 'bg-primary-600 text-white hover:bg-primary-700'
                      : 'bg-slate-100 text-slate-900 hover:bg-slate-200'
                  }`}
                >
                  {plan.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 lg:py-28 bg-slate-900">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-6">
            Gotowy zaoszczędzić 10+ godzin tygodniowo?
          </h2>
          <p className="text-lg text-slate-300 mb-8">
            Dołącz do firm, które zautomatyzowały obsługę poczty e-mail z Vero Backoffice AI.
          </p>
          <Link 
            href="/register" 
            className="inline-flex items-center gap-2 bg-primary-600 text-white px-8 py-4 rounded-lg font-semibold text-lg hover:bg-primary-700 transition-colors"
          >
            Rozpocznij darmowy trial
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-8">
            <div>
              <h3 className="font-semibold text-slate-900 mb-4">Vero Backoffice AI</h3>
              <p className="text-slate-600 text-sm">Automatyzacja procesów back-office dla firm nowoczesnych.</p>
            </div>
            <div>
              <h4 className="font-medium text-slate-900 mb-3">Produkt</h4>
              <ul className="space-y-2 text-sm text-slate-600">
                <li><Link href="#" className="hover:text-primary-600">Funkcje</Link></li>
                <li><Link href="#" className="hover:text-primary-600">Cennik</Link></li>
                <li><Link href="#" className="hover:text-primary-600">API Docs</Link></li>
                <li><Link href="#" className="hover:text-primary-600">Status</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium text-slate-900 mb-3">Firma</h4>
              <ul className="space-y-2 text-sm text-slate-600">
                <li><Link href="#" className="hover:text-primary-600">O nas</Link></li>
                <li><Link href="#" className="hover:text-primary-600">Blog</Link></li>
                <li><Link href="#" className="hover:text-primary-600">Kariera</Link></li>
                <li><Link href="#" className="hover:text-primary-600">Kontakt</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium text-slate-900 mb-3">Prawne</h4>
              <ul className="space-y-2 text-sm text-slate-600">
                <li><Link href="#" className="hover:text-primary-600">Polityka prywatności</Link></li>
                <li><Link href="#" className="hover:text-primary-600">Regulamin</Link></li>
                <li><Link href="#" className="hover:text-primary-600">RODO/GDPR</Link></li>
                <li><Link href="#" className="hover:text-primary-600">Cookies</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-12 pt-8 border-t border-slate-200 text-center text-sm text-slate-500">
            © 2024 Vero Backoffice AI. Wszelkie prawa zastrzeżone.
          </div>
        </div>
      </footer>
    </div>
  );
}

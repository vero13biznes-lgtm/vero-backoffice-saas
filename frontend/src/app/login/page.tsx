'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Building2, Mail, Lock, Eye, EyeOff, Loader2 } from 'lucide-react';
import { orgApi } from '@/lib/api';
import { useOrgStore } from '@/lib/store';

export default function LoginPage() {
  const router = useRouter();
  const setOrg = useOrgStore((s) => s.setOrg);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      // Mock login - w produkcji endpoint /auth/login
      // Tutaj symulujemy znalezienie org_id po emailu
      const mockOrgs: Record<string, {id: string, name: string}> = {
        'demo@vero.pl': { id: 'org-demo-1', name: 'Demo Firma Sp. z o.o.' },
      };
      const org = mockOrgs[formData.email];
      if (org) {
        setOrg(org.id, org.name);
        router.push('/dashboard');
      } else {
        setError('Nie znaleziono konta. Zarejestruj się lub skontaktuj się z supportem.');
      }
    } catch (err: any) {
      setError('Błąd logowania');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <Link href="/" className="inline-flex items-center gap-2 text-2xl font-bold text-primary-600 mb-6">
            <Building2 className="w-8 h-8" />
            Vero Backoffice
          </Link>
          <h2 className="text-3xl font-bold text-slate-900">Zaloguj się</h2>
          <p className="mt-2 text-slate-600">Wprowadź swoje dane, aby kontynuować.</p>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="email" className="sr-only">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                id="email"
                name="email"
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none"
                placeholder="Twój email"
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="sr-only">Hasło</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full pl-10 pr-12 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none"
                placeholder="Hasło"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 bg-primary-600 text-white rounded-lg font-semibold hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Zaloguj się'}
          </button>
        </form>

        <p className="text-center text-sm text-slate-600">
          Nie masz konta?{' '}
          <Link href="/register" className="text-primary-600 hover:text-primary-700 font-medium">
            Zarejestruj się
          </Link>
        </p>
        
        <div className="mt-6 p-4 bg-slate-100 rounded-lg text-sm text-slate-600">
          <p className="font-medium mb-1">Demo:</p>
          <p>Email: demo@vero.pl</p>
          <p>Hasło: dowolne</p>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Button, Input, Select } from '../../components/ui';
import { Building2, User, Mail, Lock, Phone } from 'lucide-react';
import toast from 'react-hot-toast';

export default function RegisterPage() {
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    businessName: '',
    ownerName: '',
    email: '',
    password: '',
    phone: '',
    currency: 'PKR',
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  if (isAuthenticated) {
    navigate('/', { replace: true });
    return null;
  }

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.businessName.trim()) errs.businessName = 'Business name is required';
    if (!form.ownerName.trim()) errs.ownerName = 'Your name is required';
    if (!form.email.trim()) errs.email = 'Email is required';
    if (!form.password || form.password.length < 6)
      errs.password = 'Password must be at least 6 characters';
    if (Object.keys(errs).length) return setErrors(errs);

    setLoading(true);
    setErrors({});
    try {
      await register(form);
      navigate('/', { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-brand-600 text-white text-lg font-bold mb-4">
            E
          </div>
          <h1 className="text-2xl font-semibold text-slate-900">Create your business</h1>
          <p className="mt-1 text-sm text-slate-500">
            Start your 14-day free trial. No credit card required.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="card p-6 space-y-4">
          <Input
            label="Business name"
            value={form.businessName}
            onChange={set('businessName')}
            placeholder="e.g. Al-Madina Store"
            leftIcon={<Building2 className="h-4 w-4" />}
            error={errors.businessName}
            required
            autoFocus
          />
          <Input
            label="Your name"
            value={form.ownerName}
            onChange={set('ownerName')}
            placeholder="Full name"
            leftIcon={<User className="h-4 w-4" />}
            error={errors.ownerName}
            required
          />
          <Input
            label="Email"
            type="email"
            value={form.email}
            onChange={set('email')}
            placeholder="you@business.com"
            leftIcon={<Mail className="h-4 w-4" />}
            error={errors.email}
            required
          />
          <Input
            label="Password"
            type="password"
            value={form.password}
            onChange={set('password')}
            placeholder="Min. 6 characters"
            leftIcon={<Lock className="h-4 w-4" />}
            error={errors.password}
            required
          />
          <Input
            label="Phone"
            value={form.phone}
            onChange={set('phone')}
            placeholder="Optional"
            leftIcon={<Phone className="h-4 w-4" />}
          />
          <Select
            label="Currency"
            value={form.currency}
            onChange={set('currency')}
          >
            <option value="PKR">PKR — Pakistani Rupee</option>
            <option value="USD">USD — US Dollar</option>
            <option value="EUR">EUR — Euro</option>
            <option value="GBP">GBP — British Pound</option>
            <option value="AED">AED — UAE Dirham</option>
            <option value="INR">INR — Indian Rupee</option>
          </Select>

          <Button type="submit" className="w-full" loading={loading}>
            Create business account
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-brand-600 hover:text-brand-700">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

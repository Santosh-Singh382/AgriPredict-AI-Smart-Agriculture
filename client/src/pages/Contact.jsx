import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Mail, Phone, MapPin, Send, Clock } from 'lucide-react';
import TextField from '../components/common/TextField.jsx';
import Button from '../components/common/Button.jsx';
import SectionHeading from '../components/common/SectionHeading.jsx';
import Reveal from '../components/common/Reveal.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const contactSchema = z.object({
  fullName: z.string().min(3, 'Please enter your full name (min 3 characters)'),
  email: z.string().email('Please enter a valid email address'),
  subject: z.string().min(3, 'Subject must be at least 3 characters'),
  message: z.string().min(10, 'Message must be at least 10 characters'),
});

const contactInfo = [
  { icon: Mail, label: 'Email', value: 'support@agripredict.ai', href: 'mailto:support@agripredict.ai' },
  { icon: Phone, label: 'Phone', value: '+91 1800-123-4567', href: 'tel:+9118001234567' },
  { icon: MapPin, label: 'Office', value: 'Pune, Maharashtra, India', href: '#' },
  { icon: Clock, label: 'Support Hours', value: 'Mon - Sat, 9AM - 6PM IST', href: '#' },
];

export default function Contact() {
  useDocumentTitle('Contact');
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(contactSchema),
    defaultValues: { fullName: '', email: '', subject: '', message: '' },
  });

  const onSubmit = async (values) => {
    setSubmitting(true);
    await new Promise((resolve) => setTimeout(resolve, 900));
    setSubmitting(false);
    toast.success('Message sent successfully! Our team will reach out shortly.');
    reset();
  };

  return (
    <>
      <section className="py-20">
        <div className="container-app">
          <SectionHeading
            badge="Contact"
            title="We would love to hear from you"
            description="Questions, partnerships or feedback — our team is ready to help you grow smarter."
          />

          <div className="grid gap-8 lg:grid-cols-5">
            <Reveal className="lg:col-span-2">
              <div className="flex h-full flex-col gap-4 rounded-2xl bg-gradient-to-br from-primary-700 via-primary-600 to-secondary-600 p-8 text-white shadow-card-lg">
                <h2 className="font-display text-xl font-bold">Contact Information</h2>
                <p className="text-sm leading-relaxed text-primary-50/90">
                  Reach out through any of these channels and our agri-support team will get back to
                  you within one business day.
                </p>
                <div className="mt-4 space-y-5">
                  {contactInfo.map(({ icon: Icon, label, value, href }) => (
                    <a key={label} href={href} className="flex items-center gap-4">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
                        <Icon size={19} />
                      </span>
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-primary-100">{label}</p>
                        <p className="text-sm font-semibold">{value}</p>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            </Reveal>

            <Reveal delay={0.1} className="lg:col-span-3">
              <form
                onSubmit={handleSubmit(onSubmit)}
                noValidate
                className="card grid gap-5 p-8"
              >
                <div className="grid gap-5 sm:grid-cols-2">
                  <TextField
                    label="Full Name"
                    icon={Send}
                    error={errors.fullName?.message}
                    autoComplete="name"
                    {...register('fullName')}
                  />
                  <TextField
                    label="Email"
                    type="email"
                    icon={Mail}
                    error={errors.email?.message}
                    autoComplete="email"
                    {...register('email')}
                  />
                </div>
                <TextField
                  label="Subject"
                  icon={Send}
                  error={errors.subject?.message}
                  {...register('subject')}
                />
                <div>
                  <div className="relative">
                    <textarea
                      rows={5}
                      placeholder=" "
                      className="input-base peer resize-none pt-5"
                      {...register('message')}
                    />
                    <label className="pointer-events-none absolute left-4 top-3.5 -translate-y-1/2 rounded px-1 text-xs text-slate-400 transition-all duration-200 peer-placeholder-shown:top-1/2 peer-placeholder-shown:text-sm peer-focus:top-3.5 peer-focus:text-xs peer-focus:text-primary-600 dark:text-slate-500 dark:peer-focus:text-primary-400">
                      Message
                    </label>
                  </div>
                  {errors.message?.message && <p className="field-error">{errors.message.message}</p>}
                </div>
                <Button type="submit" loading={submitting} fullWidth size="lg">
                  <Send size={17} />
                  Send Message
                </Button>
              </form>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}

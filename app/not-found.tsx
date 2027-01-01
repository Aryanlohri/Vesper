import { Failure } from '@/components/Failure';

export const metadata = {
  title: '404 · Page not found — Vesper',
  description: 'This page could not be found. Return to Vesper or open your dashboard.',
};

export default function NotFound() {
  return <Failure code={404} />;
}

import React from 'react';
import { Compass } from 'lucide-react';

export default function NotFound({ onHome }) {
  return (
    <div className="max-w-md mx-auto text-center py-20 space-y-4">
      <Compass className="h-12 w-12 text-sky-400 mx-auto" aria-hidden="true" />
      <h1 className="text-2xl font-bold text-white">Page not found</h1>
      <p className="text-sm text-slate-400">This link does not lead anywhere. It may be old or mistyped.</p>
      <button
        onClick={onHome}
        className="bg-sky-500 hover:bg-sky-400 text-white text-sm font-semibold px-5 py-2.5 rounded-xl"
      >
        Go to my home page
      </button>
    </div>
  );
}

import './bootstrap';

import { Component } from 'react';
import { createInertiaApp } from '@inertiajs/react';
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from './lib/ThemeContext';
import { TimeTrackerProvider } from './lib/TimeTrackerContext';

const appName = import.meta.env.VITE_APP_NAME || 'CyberWrath Projects';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-gray-50 p-6 dark:bg-[#0b0f19]">
          <div className="max-w-lg rounded-2xl border border-red-200 bg-white p-6 shadow-sm dark:border-red-500/30 dark:bg-gray-900">
            <h2 className="text-lg font-bold text-red-600">Something went wrong</h2>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">{this.state.error.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

createInertiaApp({
  title: (title) => (title ? `${title} | ${appName}` : appName),
  resolve: (name) => {
    const pages = import.meta.glob('./Pages/**/*.jsx', { eager: true });
    const page = pages[`./Pages/${name}.jsx`];

    if (!page) {
      throw new Error(`Inertia page not found: ${name}`);
    }

    return page;
  },
  setup({ el, App, props }) {
    createRoot(el).render(
      <ErrorBoundary>
        <ThemeProvider>
          <TimeTrackerProvider>
            <App {...props} />
          </TimeTrackerProvider>
        </ThemeProvider>
      </ErrorBoundary>,
    );
  },
  progress: {
    color: '#465fff',
  },
});

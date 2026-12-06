import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AppIcon } from './AppIcon';

interface AppErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  moduleName?: string;
  silent?: boolean;
  resetKey?: string;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  public state: AppErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erro inesperado ao renderizar o módulo.',
    };
  }

  public componentDidUpdate(prevProps: AppErrorBoundaryProps): void {
    if (
      this.state.hasError &&
      prevProps.resetKey !== undefined &&
      prevProps.resetKey !== this.props.resetKey
    ) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error(
        `[AppErrorBoundary:${this.props.moduleName || 'Módulo'}]`,
        error,
        info
      );
    }
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.props.fallback !== undefined) {
      return this.props.fallback;
    }

    if (this.props.silent) {
      return null;
    }

    return (
      <div
        role="alert"
        className="glass-panel rounded-2xl p-6 sm:p-8 text-center space-y-3 max-w-xl mx-auto my-6"
      >
        <div className="flex justify-center">
          <AppIcon
            name="alert"
            size={24}
            withContainer
            containerVariant="subtle"
            containerSize="lg"
            primaryColor="#F87171"
          />
        </div>
        <h2 className="font-heading text-base font-bold text-[#F3F7F5]">
          Não foi possível carregar {this.props.moduleName || 'este módulo'}
        </h2>
        <p className="text-xs text-[#94A8A0] leading-relaxed">
          {this.state.errorMessage}
        </p>
        <div className="pt-1">
          <button
            type="button"
            onClick={this.handleRetry}
            className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D] text-xs font-bold transition-all active:scale-[0.98]"
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }
}

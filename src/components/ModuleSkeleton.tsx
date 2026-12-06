import React from 'react';

interface ModuleSkeletonProps {
  variant?: 'dashboard' | 'table' | 'compact';
}

export const ModuleSkeleton: React.FC<ModuleSkeletonProps> = ({
  variant = 'dashboard',
}) => {
  if (variant === 'compact') {
    return (
      <div
        aria-busy="true"
        aria-label="Carregando conteúdo"
        className="glass-panel rounded-2xl p-5 sm:p-6 space-y-3"
      >
        <div className="ra-skeleton h-4 w-40 rounded-lg" />
        <div className="ra-skeleton h-3 w-full max-w-md rounded-lg" />
        <div className="ra-skeleton h-20 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div
      aria-busy="true"
      aria-label="Carregando módulo do painel"
      className="space-y-5"
    >
      {/* Skeleton da barra de KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="glass-card rounded-2xl p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <div className="ra-skeleton h-3 w-20 rounded" />
              <div className="ra-skeleton h-7 w-7 rounded-lg" />
            </div>
            <div className="ra-skeleton h-6 w-28 rounded-lg" />
            <div className="ra-skeleton h-2.5 w-24 rounded" />
          </div>
        ))}
      </div>

      {variant === 'table' ? (
        <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="ra-skeleton h-5 w-44 rounded-lg" />
            <div className="ra-skeleton h-8 w-32 rounded-xl" />
          </div>
          {Array.from({ length: 7 }).map((_, idx) => (
            <div
              key={idx}
              className="ra-skeleton h-11 w-full rounded-xl"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 glass-panel rounded-2xl p-5 space-y-3">
            <div className="ra-skeleton h-5 w-48 rounded-lg" />
            <div className="ra-skeleton h-48 w-full rounded-xl" />
          </div>
          <div className="lg:col-span-5 glass-panel rounded-2xl p-5 space-y-3">
            <div className="ra-skeleton h-5 w-40 rounded-lg" />
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="ra-skeleton h-9 w-full rounded-xl"
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const sizeClasses = {
  sm: 'w-4 h-4',
  md: 'w-8 h-8',
  lg: 'w-12 h-12',
  xl: 'w-16 h-16',
};

function LoadingSpinner({ size = 'md', className = '' }) {
  return (
    <div className="flex items-center justify-center">
      <div 
        className={`${sizeClasses[size]} animate-spin-slow rounded-full border-4 border-secondary-200 border-t-primary-500 ${className}`}
      />
    </div>
  );
}

export default LoadingSpinner;

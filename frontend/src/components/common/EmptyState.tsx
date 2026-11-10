import { Film } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  actionPath?: string;
}

export default function EmptyState({ icon, title, description, actionLabel, actionPath }: EmptyStateProps) {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col items-center justify-center py-20 px-4">
      <div className="text-gray-600 mb-4">
        {icon || <Film size={48} />}
      </div>
      <h3 className="text-xl font-semibold text-white mb-2">{title}</h3>
      {description && (
        <p className="text-gray-400 text-center mb-6 max-w-md">{description}</p>
      )}
      {actionLabel && actionPath && (
        <button
          onClick={() => navigate(actionPath)}
          className="btn-primary"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

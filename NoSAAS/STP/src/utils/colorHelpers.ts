export const getStatusColor = (status: string) => {
  switch (status) {
    case 'Completed':
    case 'Verified':
    case 'Approved':
      return 'text-green-400 bg-green-500/10 border border-green-500/20';
    case 'In Progress':
      return 'text-blue-400 bg-blue-500/10 border border-blue-500/20';
    case 'Pending':
      return 'text-yellow-400 bg-yellow-500/10 border border-yellow-500/20';
    case 'Rejected':
      return 'text-red-400 bg-red-500/10 border border-red-500/20';
    default:
      return 'text-gray-400 bg-gray-500/10 border border-gray-500/20';
  }
};

export const getPriorityColor = (priority: string) => {
  switch (priority) {
    case 'High':
      return 'text-red-400 bg-red-500/10 border border-red-500/20';
    case 'Medium':
      return 'text-orange-400 bg-orange-500/10 border border-orange-500/20';
    case 'Low':
      return 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20';
    default:
      return 'text-gray-400 bg-gray-500/10 border border-gray-500/20';
  }
};

export const getInputClasses = () => {
  return 'w-full px-4 py-2 bg-[#1e2432] border border-white/10 text-gray-200 rounded-lg focus:ring-2 focus:ring-[#ff6b35] focus:border-transparent placeholder:text-gray-500';
};

export const getSelectClasses = () => {
  return 'w-full px-4 py-2 bg-[#1e2432] border border-white/10 text-gray-200 rounded-lg focus:ring-2 focus:ring-[#ff6b35] focus:border-transparent';
};

export const getTextareaClasses = () => {
  return 'w-full px-4 py-2 bg-[#1e2432] border border-white/10 text-gray-200 rounded-lg focus:ring-2 focus:ring-[#ff6b35] focus:border-transparent placeholder:text-gray-500';
};

export const getButtonClasses = (variant: 'primary' | 'secondary' | 'danger' = 'primary') => {
  switch (variant) {
    case 'primary':
      return 'px-4 py-2 bg-gradient-to-r from-[#ff6b35] to-[#ff8c5a] text-white rounded-lg hover:shadow-lg hover:shadow-[#ff6b35]/20 transition-all';
    case 'secondary':
      return 'px-4 py-2 border border-white/20 text-gray-300 rounded-lg hover:bg-white/5 transition-colors';
    case 'danger':
      return 'px-4 py-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors border border-red-500/30';
  }
};

export const getCardClasses = () => {
  return 'bg-[#1a1f2e] rounded-lg border border-white/10';
};

export const getModalClasses = () => {
  return 'bg-[#1a1f2e] rounded-lg border border-white/10';
};

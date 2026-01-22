import { User } from '../App';
import { LayoutDashboard, CheckSquare, ListChecks, IndianRupee, FileText, Users, Database, Factory, Fingerprint } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

interface SidebarProps {
  currentUser: User;
}

interface MenuItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  roles: string[];
  path: string;
}

export default function Sidebar({ currentUser }: SidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const menuItems: MenuItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: <LayoutDashboard className="w-5 h-5" />,
      roles: ['Admin', 'PlantManager', 'Plant Manager', 'ProcessEngineer', 'Process Engineer', 'MechanicalEngineer', 'Mechanical Engineer', 'LabEngineer', 'Lab Engineer', 'Employee'],
      path: '/dashboard'
    },
    {
      id: 'tasks',
      label: 'Task Management',
      icon: <CheckSquare className="w-5 h-5" />,
      roles: ['Admin', 'PlantManager', 'Plant Manager', 'ProcessEngineer', 'Process Engineer', 'MechanicalEngineer', 'Mechanical Engineer', 'LabEngineer', 'Lab Engineer', 'Employee'],
      path: '/tasks'
    },
    {
      id: 'attendance',
      label: 'Attendance',
      icon: <Fingerprint className="w-5 h-5" />,
      roles: ['Admin', 'PlantManager', 'Plant Manager'],
      path: '/attendance'
    },
    {
      id: 'checklists',
      label: 'Checklists',
      icon: <ListChecks className="w-5 h-5" />,
      roles: ['Admin', 'PlantManager', 'Plant Manager', 'ProcessEngineer', 'Process Engineer', 'MechanicalEngineer', 'Mechanical Engineer', 'LabEngineer', 'Lab Engineer'],
      path: '/checklists'
    },

    {
      id: 'reports',
      label: 'Reports',
      icon: <FileText className="w-5 h-5" />,
      roles: ['Admin', 'PlantManager', 'Plant Manager'],
      path: '/reports'
    },
    {
      id: 'scada',
      label: 'SCADA Integration',
      icon: <Database className="w-5 h-5" />,
      roles: ['Admin', 'PlantManager', 'Plant Manager'],
      path: '/scada'
    },
    {
      id: 'users',
      label: 'User Management',
      icon: <Users className="w-5 h-5" />,
      roles: ['Admin'],
      path: '/users'
    }
  ];

  const filteredMenuItems = menuItems.filter(item =>
    item.roles.includes(currentUser.role)
  );

  return (
    <aside className="w-64 bg-[#141923] border-r border-white/10 flex flex-col">
      <div className="p-6 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-[#ff6b35] to-[#ff8c5a] rounded-lg flex items-center justify-center shadow-lg shadow-[#ff6b35]/20">
            <Factory className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-gray-100">STP O&M</h2>
            <p className="text-xs text-gray-400">Management System</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-4">
        <ul className="space-y-1">
          {filteredMenuItems.map((item) => {
            const isActive = location.pathname === item.path || (item.path === '/dashboard' && location.pathname === '/');

            return (
              <li key={item.id}>
                <button
                  onClick={() => navigate(item.path)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive
                    ? 'bg-gradient-to-r from-[#ff6b35] to-[#ff8c5a] text-white shadow-lg shadow-[#ff6b35]/20'
                    : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
                    }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="p-4 border-t border-white/10">
        <div className="px-4 py-3 bg-[#1e2432] rounded-lg border border-white/5">
          <p className="text-xs text-gray-500">Current Plant</p>
          <p className="text-sm text-gray-200 mt-1">STP Unit - A</p>
        </div>
      </div>
    </aside>
  );
}
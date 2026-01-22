export interface Task {
  id: string;
  title: string;
  type: 'Recurring' | 'One-Time' | 'OneTime';
  priority: 'Low' | 'Medium' | 'High';
  assignedTo: string;
  assignedToRole: string;
  dueDate: string;
  status: 'Pending' | 'InProgress' | 'Completed' | 'Verified' | 'SubmittedToPlantManager' | 'ApprovedByPlantManager' | 'RejectedByPlantManager' | 'SubmittedToAdmin' | 'ApprovedByAdmin' | 'RejectedByAdmin';
  description: string;
  checklistId?: string;
  createdBy: string;
  createdById?: string;
  createdAt: string;
  completedAt?: string;
  attachments?: string[];
  recurrence?: 'Daily' | 'Weekly' | 'Monthly' | 'Quarterly';
  assignedToId?: string;

  // Approval workflow fields
  submittedById?: string;
  submittedAt?: string;
  plantManagerApprovedById?: string;
  plantManagerApprovedAt?: string;
  plantManagerRejectedById?: string;
  plantManagerRejectedAt?: string;
  plantManagerRejectionReason?: string;
  adminApprovedById?: string;
  adminApprovedAt?: string;
  adminRejectedById?: string;
  adminRejectedAt?: string;
  adminRejectionReason?: string;
  submissionCount?: number;
}

export interface ChecklistTemplate {
  id: string;
  name: string;
  description: string;
  items: ChecklistItem[];
  createdBy: string;
  createdAt: string;
  category: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
  required: boolean;
}

export interface ExpenseDocument {
  id: string;
  fileName: string;
  filePath: string;
  fileSize: number;
  uploadedAt: string;
}

export interface Expense {
  id: string;
  description: string;
  taskId: string;
  taskTitle: string;
  amount: number;
  requestedBy: string;
  requestedByRole: string;
  requestedAt: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
  documents: (string | ExpenseDocument)[]; // Support both old and new format
}

export interface Notification {
  id: string;
  type: 'task_assigned' | 'task_submitted' | 'task_overdue' | 'expense_approved' | 'expense_rejected' | 'checklist_completed' | 'task_approved' | 'task_rejected';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  userId: string;
  task_id?: string; // Optional task ID for task-based notifications
}

export interface AttendanceRecord {
  id: string;
  userId: string;
  userName: string;
  userRole: string;
  date: string;
  checkIn: string;
  checkOut?: string;
  status: 'Present' | 'Absent' | 'Late' | 'HalfDay' | 'OnLeave';
  location: string;
  deviceId: string;
  workHours?: number;
  notes?: string;
}

export interface AttendanceIntegration {
  lastSync: string;
  syncFrequency: string;
  deviceType: 'Biometric' | 'RFID' | 'Mobile App' | 'Manual';
  connectedDevices: number;
  status: 'Connected' | 'Disconnected' | 'Error';
}

export const initializeMockData = () => {
  // Initialize tasks if not exists
  if (!localStorage.getItem('tasks')) {
    const mockTasks: Task[] = [
      {
        id: '1',
        title: 'Daily pH Level Check',
        type: 'Recurring',
        priority: 'High',
        assignedTo: 'Process Engineer',
        assignedToRole: 'Process Engineer',
        dueDate: new Date().toISOString().split('T')[0],
        status: 'InProgress',
        description: 'Monitor and record pH levels in all treatment tanks',
        checklistId: '1',
        createdBy: 'Admin User',
        createdAt: new Date(Date.now() - 86400000).toISOString(),
        recurrence: 'Daily'
      },
      {
        id: '2',
        title: 'Pump Motor Maintenance',
        type: 'One-Time',
        priority: 'Medium',
        assignedTo: 'Mechanical Engineer',
        assignedToRole: 'Mechanical Engineer',
        dueDate: new Date(Date.now() + 172800000).toISOString().split('T')[0],
        status: 'Pending',
        description: 'Routine maintenance of primary pump motor #3',
        checklistId: '2',
        createdBy: 'Plant Manager',
        createdAt: new Date(Date.now() - 43200000).toISOString()
      },
      {
        id: '3',
        title: 'Weekly Sludge Analysis',
        type: 'Recurring',
        priority: 'High',
        assignedTo: 'Process Engineer',
        assignedToRole: 'Process Engineer',
        dueDate: new Date(Date.now() - 86400000).toISOString().split('T')[0],
        status: 'Completed',
        description: 'Collect and analyze sludge samples from settling tanks',
        checklistId: '3',
        createdBy: 'Admin User',
        createdAt: new Date(Date.now() - 604800000).toISOString(),
        completedAt: new Date(Date.now() - 3600000).toISOString(),
        recurrence: 'Weekly'
      },
      {
        id: '4',
        title: 'Filter Cleaning',
        type: 'Recurring',
        priority: 'Medium',
        assignedTo: 'Mechanical Engineer',
        assignedToRole: 'Mechanical Engineer',
        dueDate: new Date().toISOString().split('T')[0],
        status: 'Pending',
        description: 'Clean and inspect all sand filters',
        createdBy: 'Plant Manager',
        createdAt: new Date(Date.now() - 259200000).toISOString(),
        recurrence: 'Weekly'
      }
    ];
    localStorage.setItem('tasks', JSON.stringify(mockTasks));
  }

  // Initialize checklist templates
  if (!localStorage.getItem('checklists')) {
    const mockChecklists: ChecklistTemplate[] = [
      {
        id: '1',
        name: 'pH Level Monitoring',
        description: 'Standard checklist for daily pH monitoring',
        category: 'Water Quality',
        createdBy: 'Admin User',
        createdAt: new Date(Date.now() - 2592000000).toISOString(),
        items: [
          { id: '1-1', text: 'Calibrate pH meter', completed: false, required: true },
          { id: '1-2', text: 'Record inlet pH level', completed: false, required: true },
          { id: '1-3', text: 'Record outlet pH level', completed: false, required: true },
          { id: '1-4', text: 'Check pH adjustment system', completed: false, required: true },
          { id: '1-5', text: 'Document any anomalies', completed: false, required: false }
        ]
      },
      {
        id: '2',
        name: 'Pump Motor Maintenance',
        description: 'Comprehensive pump maintenance checklist',
        category: 'Mechanical',
        createdBy: 'Admin User',
        createdAt: new Date(Date.now() - 2592000000).toISOString(),
        items: [
          { id: '2-1', text: 'Check motor temperature', completed: false, required: true },
          { id: '2-2', text: 'Inspect bearings for wear', completed: false, required: true },
          { id: '2-3', text: 'Lubricate moving parts', completed: false, required: true },
          { id: '2-4', text: 'Check electrical connections', completed: false, required: true },
          { id: '2-5', text: 'Test vibration levels', completed: false, required: true },
          { id: '2-6', text: 'Clean motor housing', completed: false, required: false }
        ]
      },
      {
        id: '3',
        name: 'Sludge Analysis',
        description: 'Weekly sludge quality assessment',
        category: 'Laboratory',
        createdBy: 'Admin User',
        createdAt: new Date(Date.now() - 2592000000).toISOString(),
        items: [
          { id: '3-1', text: 'Collect sample from settling tank', completed: false, required: true },
          { id: '3-2', text: 'Measure sludge volume index (SVI)', completed: false, required: true },
          { id: '3-3', text: 'Test total suspended solids', completed: false, required: true },
          { id: '3-4', text: 'Record moisture content', completed: false, required: true },
          { id: '3-5', text: 'Photograph sample', completed: false, required: false }
        ]
      }
    ];
    localStorage.setItem('checklists', JSON.stringify(mockChecklists));
  }

  // Initialize expenses
  if (!localStorage.getItem('expenses')) {
    const mockExpenses: Expense[] = [
      {
        id: '1',
        description: 'Replacement bearings for pump motor #3',
        taskId: '2',
        taskTitle: 'Pump Motor Maintenance',
        amount: 4500,
        requestedBy: 'Mechanical Engineer',
        requestedByRole: 'Mechanical Engineer',
        requestedAt: new Date(Date.now() - 172800000).toISOString(),
        status: 'Pending',
        documents: ['Invoice_BRG_2023_001.pdf']
      },
      {
        id: '2',
        description: 'pH calibration solution and chemicals',
        taskId: '1',
        taskTitle: 'Daily pH Level Check',
        amount: 1200,
        requestedBy: 'Process Engineer',
        requestedByRole: 'Process Engineer',
        requestedAt: new Date(Date.now() - 86400000).toISOString(),
        status: 'Approved',
        approvedBy: 'Plant Manager',
        approvedAt: new Date(Date.now() - 43200000).toISOString(),
        documents: ['Quote_Chemicals_001.pdf']
      },
      {
        id: '3',
        description: 'Emergency valve replacement',
        taskId: '4',
        taskTitle: 'Filter Cleaning',
        amount: 8900,
        requestedBy: 'Mechanical Engineer',
        requestedByRole: 'Mechanical Engineer',
        requestedAt: new Date(Date.now() - 259200000).toISOString(),
        status: 'Rejected',
        approvedBy: 'Plant Manager',
        approvedAt: new Date(Date.now() - 172800000).toISOString(),
        rejectionReason: 'Insufficient budget allocation for this quarter',
        documents: ['Emergency_Valve_Quote.pdf']
      }
    ];
    localStorage.setItem('expenses', JSON.stringify(mockExpenses));
  }

  // Initialize notifications
  if (!localStorage.getItem('notifications')) {
    const mockNotifications: Notification[] = [
      {
        id: '1',
        type: 'task_overdue',
        title: 'Task Overdue',
        message: 'Weekly Sludge Analysis is overdue',
        timestamp: new Date(Date.now() - 3600000).toISOString(),
        read: false,
        userId: 'all'
      },
      {
        id: '2',
        type: 'expense_approved',
        title: 'Expense Approved',
        message: 'Your expense request for ₹1,200 has been approved',
        timestamp: new Date(Date.now() - 43200000).toISOString(),
        read: false,
        userId: 'Process Engineer'
      },
      {
        id: '3',
        type: 'task_assigned',
        title: 'New Task Assigned',
        message: 'You have been assigned: Pump Motor Maintenance',
        timestamp: new Date(Date.now() - 86400000).toISOString(),
        read: true,
        userId: 'Mechanical Engineer'
      }
    ];
    localStorage.setItem('notifications', JSON.stringify(mockNotifications));
  }

  // Initialize users
  if (!localStorage.getItem('users')) {
    const mockUsers = [
      { id: '1', name: 'Admin User', email: 'admin@stp.com', role: 'Admin', isActive: true },
      { id: '2', name: 'Rajesh Kumar', email: 'rajesh@stp.com', role: 'Plant Manager', isActive: true },
      { id: '3', name: 'Priya Sharma', email: 'priya@stp.com', role: 'Process Engineer', isActive: true },
      { id: '4', name: 'Amit Patel', email: 'amit@stp.com', role: 'Mechanical Engineer', isActive: true },
      { id: '5', name: 'Sneha Reddy', email: 'sneha@stp.com', role: 'Process Engineer', isActive: false },
      { id: '6', name: 'John Doe', email: 'john@stp.com', role: 'Employee', isActive: true }
    ];
    localStorage.setItem('users', JSON.stringify(mockUsers));
  }

  // Initialize SCADA data
  if (!localStorage.getItem('scadaData')) {
    const mockScadaData = {
      lastSync: new Date(Date.now() - 3600000).toISOString(),
      syncFrequency: 'Daily',
      status: 'Connected',
      dataPoints: [
        { parameter: 'Inlet Flow Rate', value: '125 m³/hr', timestamp: new Date().toISOString(), unit: 'm³/hr' },
        { parameter: 'Outlet Flow Rate', value: '122 m³/hr', timestamp: new Date().toISOString(), unit: 'm³/hr' },
        { parameter: 'BOD Level', value: '18 mg/L', timestamp: new Date().toISOString(), unit: 'mg/L' },
        { parameter: 'COD Level', value: '45 mg/L', timestamp: new Date().toISOString(), unit: 'mg/L' },
        { parameter: 'Dissolved Oxygen', value: '6.2 mg/L', timestamp: new Date().toISOString(), unit: 'mg/L' },
        { parameter: 'Temperature', value: '28°C', timestamp: new Date().toISOString(), unit: '°C' }
      ]
    };
    localStorage.setItem('scadaData', JSON.stringify(mockScadaData));
  }

  // Initialize attendance records
  if (!localStorage.getItem('attendance')) {
    const today = new Date();
    const mockAttendance: AttendanceRecord[] = [];

    // Generate attendance for last 7 days
    for (let i = 0; i < 7; i++) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];

      // Admin User
      mockAttendance.push({
        id: `att-${i}-1`,
        userId: '1',
        userName: 'Admin User',
        userRole: 'Admin',
        date: dateStr,
        checkIn: `${dateStr}T08:${45 + Math.floor(Math.random() * 15)}:00`,
        checkOut: `${dateStr}T17:${30 + Math.floor(Math.random() * 30)}:00`,
        status: 'Present',
        location: 'STP Unit - A',
        deviceId: 'BIO-001',
        workHours: 8.5 + Math.random() * 1,
        notes: ''
      });

      // Plant Manager
      mockAttendance.push({
        id: `att-${i}-2`,
        userId: '2',
        userName: 'Rajesh Kumar',
        userRole: 'Plant Manager',
        date: dateStr,
        checkIn: `${dateStr}T08:${30 + Math.floor(Math.random() * 20)}:00`,
        checkOut: `${dateStr}T17:${40 + Math.floor(Math.random() * 20)}:00`,
        status: i === 2 ? 'Late' : 'Present',
        location: 'STP Unit - A',
        deviceId: 'BIO-001',
        workHours: 8.5 + Math.random() * 1,
        notes: i === 2 ? 'Late due to traffic' : ''
      });

      // Process Engineer
      mockAttendance.push({
        id: `att-${i}-3`,
        userId: '3',
        userName: 'Priya Sharma',
        userRole: 'Process Engineer',
        date: dateStr,
        checkIn: `${dateStr}T08:${50 + Math.floor(Math.random() * 10)}:00`,
        checkOut: i === 0 ? undefined : `${dateStr}T17:${15 + Math.floor(Math.random() * 30)}:00`,
        status: i === 5 ? 'OnLeave' : (i === 0 ? 'Present' : 'Present'),
        location: 'STP Unit - A',
        deviceId: 'BIO-002',
        workHours: i === 0 ? undefined : 8 + Math.random() * 1,
        notes: i === 5 ? 'Planned leave' : ''
      });

      // Mechanical Engineer
      mockAttendance.push({
        id: `att-${i}-4`,
        userId: '4',
        userName: 'Amit Patel',
        userRole: 'Mechanical Engineer',
        date: dateStr,
        checkIn: `${dateStr}T08:${40 + Math.floor(Math.random() * 20)}:00`,
        checkOut: `${dateStr}T17:${20 + Math.floor(Math.random() * 40)}:00`,
        status: i === 3 ? 'HalfDay' : 'Present',
        location: 'STP Unit - A',
        deviceId: 'BIO-002',
        workHours: i === 3 ? 4.5 : 8.5 + Math.random() * 0.5,
        notes: i === 3 ? 'Medical appointment' : ''
      });
    }

    localStorage.setItem('attendance', JSON.stringify(mockAttendance));
  }

  // Initialize attendance integration config
  if (!localStorage.getItem('attendanceIntegration')) {
    const mockIntegration: AttendanceIntegration = {
      lastSync: new Date(Date.now() - 300000).toISOString(),
      syncFrequency: 'Real-time',
      deviceType: 'Biometric',
      connectedDevices: 2,
      status: 'Connected'
    };
    localStorage.setItem('attendanceIntegration', JSON.stringify(mockIntegration));
  }
};

export const getTasks = (): Task[] => {
  const data = localStorage.getItem('tasks');
  return data ? JSON.parse(data) : [];
};

export const saveTasks = (tasks: Task[]) => {
  localStorage.setItem('tasks', JSON.stringify(tasks));
};

export const getChecklists = (): ChecklistTemplate[] => {
  const data = localStorage.getItem('checklists');
  return data ? JSON.parse(data) : [];
};

export const saveChecklists = (checklists: ChecklistTemplate[]) => {
  localStorage.setItem('checklists', JSON.stringify(checklists));
};

export const getExpenses = (): Expense[] => {
  const data = localStorage.getItem('expenses');
  return data ? JSON.parse(data) : [];
};

export const saveExpenses = (expenses: Expense[]) => {
  localStorage.setItem('expenses', JSON.stringify(expenses));
};

export const getNotifications = (): Notification[] => {
  const data = localStorage.getItem('notifications');
  return data ? JSON.parse(data) : [];
};

export const saveNotifications = (notifications: Notification[]) => {
  localStorage.setItem('notifications', JSON.stringify(notifications));
};

export const getAttendance = (): AttendanceRecord[] => {
  const data = localStorage.getItem('attendance');
  return data ? JSON.parse(data) : [];
};

export const saveAttendance = (attendance: AttendanceRecord[]) => {
  localStorage.setItem('attendance', JSON.stringify(attendance));
};

export const getAttendanceIntegration = (): AttendanceIntegration | null => {
  const data = localStorage.getItem('attendanceIntegration');
  return data ? JSON.parse(data) : null;
};

export const saveAttendanceIntegration = (config: AttendanceIntegration) => {
  localStorage.setItem('attendanceIntegration', JSON.stringify(config));
};
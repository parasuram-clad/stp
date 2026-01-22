import { useState, useEffect, useMemo } from 'react';
import { User } from '../App';
import { taskService } from '../services/taskService';
import { expenseService } from '../services/expenseService';
import { FileText, Download, Calendar, TrendingUp, BarChart3, ChevronDown, ChevronUp, CheckSquare, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface ReportsProps {
  currentUser: User;
}

export default function Reports({ currentUser }: ReportsProps) {
  const [reportType, setReportType] = useState('summary');
  const [dateRange, setDateRange] = useState('month');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [tasks, setTasks] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [expandedTaskDetails, setExpandedTaskDetails] = useState<any>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const [dashboardStats, setDashboardStats] = useState<any>(null);

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [tasksData, expensesData, tStats, eStats] = await Promise.all([
          taskService.getAllTasks(),
          expenseService.getAllExpenses(),
          taskService.getTaskStats(),
          expenseService.getExpenseStats()
        ]);
        setTasks(tasksData);
        setExpenses(expensesData);
        setDashboardStats({
          ...tStats,
          ...eStats
        });
      } catch (error) {
        console.error('Failed to fetch report data:', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  // Filter Data based on Range & Type (for statistics and cards)
  const { filteredTasks, filteredExpenses } = useMemo(() => {
    const now = new Date();
    let start = new Date(0); // Default to beginning of time
    let end = new Date(8640000000000000); // Default to far future

    // For 'all', we keep the default range (all time)
    if (dateRange === 'today') {
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      end = new Date(activeEndDate(start));
    } else if (dateRange === 'week') {
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const day = today.getDay();
      const diff = today.getDate() - day + (day === 0 ? -6 : 1);
      start = new Date(today.setDate(diff));
      end = new Date(start);
      end.setDate(start.getDate() + 7);
    } else if (dateRange === 'month') {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      end.setHours(23, 59, 59, 999);
    } else if (dateRange === 'quarter') {
      const quarter = Math.floor(now.getMonth() / 3);
      start = new Date(now.getFullYear(), quarter * 3, 1);
      end = new Date(now.getFullYear(), (quarter + 1) * 3, 0);
      end.setHours(23, 59, 59, 999);
    } else if (dateRange === 'custom') {
      if (startDate) start = new Date(startDate);
      if (endDate) {
        end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
      }
    }

    function activeEndDate(d: Date) {
      const next = new Date(d);
      next.setHours(23, 59, 59, 999);
      return next;
    }

    const filterDate = (dateStr: string) => {
      if (!dateStr) return false;
      const d = new Date(dateStr);
      return d >= start && d <= end;
    };

    const fTasks = tasks.filter(t => filterDate(t.dueDate || t.createdAt));
    const fExpenses = expenses.filter(e => filterDate(e.requestedAt || e.createdAt));

    return { filteredTasks: fTasks, filteredExpenses: fExpenses };
  }, [tasks, expenses, dateRange, startDate, endDate]);

  // Separate filtering for the detailed table - shows ALL tasks when dateRange is 'all'
  const tableFilteredTasks = useMemo(() => {
    if (dateRange === 'all') {
      return tasks; // Return all tasks without date filtering
    }
    return filteredTasks; // Use the date-filtered tasks
  }, [dateRange, tasks, filteredTasks]);

  // Pagination Logic
  useEffect(() => {
    setCurrentPage(1);
  }, [dateRange, startDate, endDate, reportType]);

  const paginatedTasks = useMemo(() => {
    const firstIndex = (currentPage - 1) * itemsPerPage;
    return tableFilteredTasks.slice(firstIndex, firstIndex + itemsPerPage);
  }, [tableFilteredTasks, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(tableFilteredTasks.length / itemsPerPage);

  // Calculate statistics based on filtered tasks (respects Period filter)
  const getTaskTotalExpense = (taskId: string) => {
    return filteredExpenses
      .filter(e => e.taskId === taskId)
      .reduce((sum, e) => sum + Number(e.amount), 0);
  };

  const stats = {
    // Task stats based on filtered period
    totalTasks: filteredTasks.length,
    completedTasks: filteredTasks.filter(t => t.status === 'Completed').length,
    pendingTasks: filteredTasks.filter(t => t.status === 'Pending').length,
    inProgressTasks: filteredTasks.filter(t => t.status === 'InProgress').length,
    overdueTasks: filteredTasks.filter(t => {
      if (!t.dueDate) return false;
      const dueDate = new Date(t.dueDate);
      dueDate.setHours(0, 0, 0, 0);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return dueDate < today && !['Completed', 'Verified', 'ApprovedByAdmin'].includes(t.status);
    }).length,

    // Expense stats based on filtered period
    totalExpenses: filteredTasks.reduce((sum, t) => sum + getTaskTotalExpense(t.id), 0),
    approvedExpenses: filteredTasks.reduce((sum, t) => {
      const taskApprovedExpenses = filteredExpenses
        .filter(e => e.taskId === t.id && e.status === 'Approved')
        .reduce((s, e) => s + Number(e.amount), 0);
      return sum + taskApprovedExpenses;
    }, 0),
    pendingApprovals: filteredTasks.filter(t => ['SubmittedToPlantManager', 'ApprovedByPlantManager', 'SubmittedToAdmin'].includes(t.status)).length,

    checklistCompliance: filteredTasks.filter(t => t.checklistId && (t.status === 'Completed' || t.status === 'ApprovedByAdmin')).length,
    totalWithChecklists: filteredTasks.filter(t => t.checklistId).length,

    recurringTasks: filteredTasks.filter(t => t.type === 'Recurring').length,
    oneTimeTasks: filteredTasks.filter(t => t.type === 'OneTime').length
  };

  const complianceRate = stats.totalWithChecklists > 0
    ? ((stats.checklistCompliance / stats.totalWithChecklists) * 100).toFixed(1)
    : '0';

  const completionRate = stats.totalTasks > 0
    ? ((stats.completedTasks / stats.totalTasks) * 100).toFixed(1)
    : '0';

  const handleTaskExpand = async (taskId: string) => {
    if (expandedTaskId === taskId) {
      setExpandedTaskId(null);
      setExpandedTaskDetails(null);
      return;
    }

    setExpandedTaskId(taskId);
    setIsLoadingDetails(true);
    try {
      const details = await taskService.getTask(taskId);
      setExpandedTaskDetails(details);
    } catch (error) {
      console.error('Failed to fetch task details:', error);
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const handleExport = async (format: 'pdf' | 'excel') => {
    setIsLoading(true);
    try {
      // Fetch full details for all filtered tasks to get checklist items
      const detailsPromises = tableFilteredTasks.map(t => taskService.getTask(t.id));
      const detailedTasks = await Promise.all(detailsPromises);

      // Helper to format date for filename
      const formatDate = (d: Date) => d.toISOString().split('T')[0];
      const filenameDateRange = dateRange === 'custom' && startDate && endDate
        ? `${startDate}_to_${endDate}`
        : formatDate(new Date());
      const filenameBase = `${reportType}_${dateRange}_${filenameDateRange}`;

      if (format === 'pdf') {
        const doc = new jsPDF();
        const title = `Report: ${reportType.toUpperCase()} - ${dateRange.toUpperCase()}`;
        doc.text(title, 14, 15);
        doc.setFontSize(10);
        doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 22);

        let yPos = 30;

        if (shouldShow('tasks')) {
          // Table 1: Summary
          doc.text("Task Management Report", 14, yPos);
          yPos += 5;
          const tableColumn = ["Task Title", "Checklist Template", "Priority", "Assigned To", "Role", "Created By", "Total Expense", "Status", "Due Date"];
          const tableRows: any[] = [];

          tableFilteredTasks.forEach(task => {
            const taskData = [
              task.title,
              task.checklist_name || '-',
              task.priority,
              task.assignedTo || 'Unassigned',
              task.assignedToRole || '-',
              task.createdBy || '-',
              getTaskTotalExpense(task.id).toLocaleString(),
              task.status,
              task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '-'
            ];
            tableRows.push(taskData);
          });

          autoTable(doc, {
            head: [tableColumn],
            body: tableRows,
            startY: yPos,
            styles: { fontSize: 8 },
            headStyles: { fillColor: [66, 133, 244] }
          });

          // @ts-ignore
          yPos = doc.lastAutoTable.finalY + 15;

          // Table 2: Detailed Checklist Items
          doc.addPage();
          doc.text("Task Details - Checklist Breakdown", 14, 15);

          const fullDetailedColumn = [
            "Task Title", "Checklist Template", "Priority", "Assigned To", "Role", "Created By",
            "Total Exp", "Status", "Due Date", "Checklist Item", "Item Exp"
          ];

          const detailedRows: any[] = [];

          detailedTasks.forEach(task => {
            const taskTotalExp = getTaskTotalExpense(task.id);

            if (task.checklist_items && task.checklist_items.length > 0) {
              task.checklist_items.forEach((item: any) => {
                detailedRows.push([
                  task.title,
                  task.checklist_name || '-',
                  task.priority,
                  task.assignedTo || 'Unassigned',
                  task.assignedToRole || '-',
                  task.createdBy || '-',
                  taskTotalExp.toLocaleString(),
                  task.status,
                  task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '-',
                  item.text || '-',
                  item.expenseAmount ? Number(item.expenseAmount).toLocaleString() : '-'
                ]);
              });
            } else {
              // Task with no checklist items
              detailedRows.push([
                task.title,
                task.checklist_name || '-',
                task.priority,
                task.assignedTo || 'Unassigned',
                task.assignedToRole || '-',
                task.createdBy || '-',
                taskTotalExp.toLocaleString(),
                task.status,
                task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '-',
                '-',
                '-'
              ]);
            }
          });

          autoTable(doc, {
            head: [fullDetailedColumn],
            body: detailedRows,
            startY: 20,
            styles: { fontSize: 7, cellPadding: 1 },
            headStyles: { fillColor: [255, 140, 0] }
          });
        }

        doc.save(`${filenameBase}.pdf`);
      } else {
        // Export Excel using xlsx
        const wb = XLSX.utils.book_new();
        const filename = `${filenameBase}.xlsx`;

        // Sheet 1: Task Summary
        if (shouldShow('tasks')) {
          const taskData = tableFilteredTasks.map(t => ({
            'Task Title': t.title,
            'Checklist Template': t.checklist_name || '-',
            'Priority': t.priority,
            'Assigned To': t.assignedTo || 'Unassigned',
            'Assigned to Role': t.assignedToRole || '-',
            'Created By': t.createdBy || '-',
            'Total Expense': getTaskTotalExpense(t.id),
            'Status': t.status,
            'Due Date': t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '-'
          }));
          const wsTasks = XLSX.utils.json_to_sheet(taskData);
          XLSX.utils.book_append_sheet(wb, wsTasks, "Tasks Summary");

          // Sheet 2: Task Granular Details
          const detailedData: any[] = [];
          detailedTasks.forEach(task => {
            const taskTotalExp = getTaskTotalExpense(task.id);

            if (task.checklist_items && task.checklist_items.length > 0) {
              task.checklist_items.forEach((item: any) => {
                detailedData.push({
                  'Task Title': task.title,
                  'Checklist Template': task.checklist_name || '-',
                  'Priority': task.priority,
                  'Assigned To': task.assignedTo || 'Unassigned',
                  'Assigned to Role': task.assignedToRole || '-',
                  'Created By': task.createdBy || '-',
                  'Total Expense': taskTotalExp,
                  'Status': task.status,
                  'Due Date': task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '-',
                  'Checklist Item Name': item.text || '-',
                  'Checklist Item Expense': item.expenseAmount ? Number(item.expenseAmount) : 0
                });
              });
            } else {
              detailedData.push({
                'Task Title': task.title,
                'Checklist Template': task.checklist_name || '-',
                'Priority': task.priority,
                'Assigned To': task.assignedTo || 'Unassigned',
                'Assigned to Role': task.assignedToRole || '-',
                'Created By': task.createdBy || '-',
                'Total Expense': taskTotalExp,
                'Status': task.status,
                'Due Date': task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '-',
                'Checklist Item Name': '-',
                'Checklist Item Expense': '-'
              });
            }
          });

          const wsDetailed = XLSX.utils.json_to_sheet(detailedData);
          XLSX.utils.book_append_sheet(wb, wsDetailed, "Task Details");
        }

        XLSX.writeFile(wb, filename);
      }
    } catch (error) {
      console.error('Export failed:', error);
      alert('Failed to generate report. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const getTasksByPriority = () => {
    return {
      high: filteredTasks.filter(t => t.priority === 'High').length,
      medium: filteredTasks.filter(t => t.priority === 'Medium').length,
      low: filteredTasks.filter(t => t.priority === 'Low').length
    };
  };

  const priorityStats = getTasksByPriority();

  if (isLoading) {
    return (
      <div className="p-6 max-w-7xl mx-auto flex items-center justify-center h-96">
        <div className="flex flex-col items-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mb-4"></div>
          <p className="text-gray-400">Generating reports...</p>
        </div>
      </div>
    );
  }

  // Helper to check if we should show a section
  const shouldShow = (section: 'tasks' | 'expenses' | 'compliance') => {
    if (reportType === 'summary') return true;
    return reportType === section;
  };

  return (
    <div className="p-6 max-w-7xl mx-auto print:p-0">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 print:hidden">
        <div>
          <h2 className="text-gray-100">Reports & Analytics</h2>
          <p className="text-gray-400 mt-1">Generate and export operational reports</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => handleExport('pdf')}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export PDF
          </button>
          <button
            onClick={() => handleExport('excel')}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export Excel
          </button>
        </div>
      </div>

      {/* Report Controls */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6 print:hidden">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* 
          <div>
            <label className="block text-sm text-gray-700 mb-2">Report Type</label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="summary">Summary Report</option>
              <option value="tasks">Task Performance</option>
               <option value="expenses">Expense Analysis</option> 
              <option value="compliance">Checklist Compliance</option>
            </select>
          </div>
          */}

          <div>
            <label className="block text-sm text-gray-700 mb-2">Period</label>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All</option>
              <option value="today">Today</option>
              <option value="week">This Week</option>
              <option value="month">This Month</option>
              <option value="quarter">This Quarter</option>
              <option value="custom">Custom Range</option>
            </select>
          </div>

          {dateRange === 'custom' && (
            <>
              <div>
                <label className="block text-sm text-gray-700 mb-2">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-700 mb-2">End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {(shouldShow('tasks') || reportType === 'compliance') && (
          <>
            <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-6 rounded-lg border border-blue-200">
              <div className="flex items-center justify-between mb-2">
                <p className="text-blue-900 text-sm">Task Completion Rate</p>
                <TrendingUp className="w-5 h-5 text-blue-700" />
              </div>
              <p className="text-blue-900">{completionRate}%</p>
              <p className="text-xs text-blue-700 mt-1">{stats.completedTasks} of {stats.totalTasks} completed</p>
            </div>

            <div className="bg-gradient-to-br from-orange-50 to-orange-100 p-6 rounded-lg border border-orange-200">
              <div className="flex items-center justify-between mb-2">
                <p className="text-orange-900 text-sm">Overdue Tasks</p>
                <Calendar className="w-5 h-5 text-orange-700" />
              </div>
              <p className="text-orange-900">{stats.overdueTasks}</p>
              <p className="text-xs text-orange-700 mt-1">Requires attention</p>
            </div>
          </>
        )}

        {shouldShow('compliance') && (
          <div className="bg-gradient-to-br from-green-50 to-green-100 p-6 rounded-lg border border-green-200">
            <div className="flex items-center justify-between mb-2">
              <p className="text-green-900 text-sm">Checklist Compliance</p>
              <BarChart3 className="w-5 h-5 text-green-700" />
            </div>
            <p className="text-green-900">{complianceRate}%</p>
            <p className="text-xs text-green-700 mt-1">{stats.checklistCompliance} compliant tasks</p>
          </div>
        )}

        {shouldShow('expenses') && (
          <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-6 rounded-lg border border-purple-200">
            <div className="flex items-center justify-between mb-2">
              <p className="text-purple-900 text-sm">Total Expenses</p>
              <FileText className="w-5 h-5 text-purple-700" />
            </div>
            <p className="text-purple-900">₹{stats.totalExpenses.toLocaleString()}</p>
            <p className="text-xs text-purple-700 mt-1">₹{stats.approvedExpenses.toLocaleString()} approved</p>
          </div>
        )}
      </div>

      {/* Detailed Reports */}
      {/*
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        // Task Analysis & Priority
        {shouldShow('tasks') && (
          <>
            <div className="bg-white rounded-lg border border-gray-200 p-6 break-inside-avoid">
              <h3 className="text-gray-900 mb-4">Task Analysis</h3>

              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-gray-600">Completed</span>
                    <span className="text-sm text-gray-900">{stats.completedTasks}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-green-500 h-2 rounded-full"
                      style={{ width: `${(stats.completedTasks / (stats.totalTasks || 1)) * 100}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-gray-600">In Progress</span>
                    <span className="text-sm text-gray-900">{stats.inProgressTasks}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-blue-500 h-2 rounded-full"
                      style={{ width: `${(stats.inProgressTasks / (stats.totalTasks || 1)) * 100}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-gray-600">Pending</span>
                    <span className="text-sm text-gray-900">{stats.pendingTasks}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-yellow-500 h-2 rounded-full"
                      style={{ width: `${(stats.pendingTasks / (stats.totalTasks || 1)) * 100}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-gray-600">Overdue</span>
                    <span className="text-sm text-gray-900">{stats.overdueTasks}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-red-500 h-2 rounded-full"
                      style={{ width: `${(stats.overdueTasks / (stats.totalTasks || 1)) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg border border-gray-200 p-6 break-inside-avoid">
              <h3 className="text-gray-900 mb-4">Task Priority Distribution</h3>

              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-red-500"></div>
                      <span className="text-sm text-gray-600">High Priority</span>
                    </div>
                    <span className="text-sm text-gray-900">{priorityStats.high}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-red-500 h-2 rounded-full"
                      style={{ width: `${(priorityStats.high / (stats.totalTasks || 1)) * 100}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-orange-500"></div>
                      <span className="text-sm text-gray-600">Medium Priority</span>
                    </div>
                    <span className="text-sm text-gray-900">{priorityStats.medium}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-orange-500 h-2 rounded-full"
                      style={{ width: `${(priorityStats.medium / (stats.totalTasks || 1)) * 100}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-green-500"></div>
                      <span className="text-sm text-gray-600">Low Priority</span>
                    </div>
                    <span className="text-sm text-gray-900">{priorityStats.low}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-green-500 h-2 rounded-full"
                      style={{ width: `${(priorityStats.low / (stats.totalTasks || 1)) * 100}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-6 border-t border-gray-200">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Recurring Tasks</span>
                  <span className="text-sm text-gray-900">{stats.recurringTasks}</span>
                </div>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-sm text-gray-600">One-Time Tasks</span>
                  <span className="text-sm text-gray-900">{stats.oneTimeTasks}</span>
                </div>
              </div>
            </div>
          </>
        )}

        {shouldShow('expenses') && (
          <div className="bg-white rounded-lg border border-gray-200 p-6 break-inside-avoid">
            <h3 className="text-gray-900 mb-4">Expense Summary</h3>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg">
                <div>
                  <p className="text-sm text-green-700">Approved Amount</p>
                  <p className="text-green-900 mt-1 font-bold">₹{stats.approvedExpenses.toLocaleString()}</p>
                </div>
                <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                  <span className="text-green-700 font-bold">₹</span>
                </div>
              </div>

              <div className="flex items-center justify-between p-4 bg-yellow-50 rounded-lg">
                <div>
                  <p className="text-sm text-yellow-700">Pending Approvals</p>
                  <p className="text-yellow-900 mt-1">{stats.pendingApprovals} tasks</p>
                </div>
                <div className="w-10 h-10 bg-yellow-100 rounded-full flex items-center justify-center">
                  <Clock className="w-5 h-5 text-yellow-700" />
                </div>
              </div>

              <div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg">
                <div>
                  <p className="text-sm text-blue-700">Total Requested</p>
                  <p className="text-blue-900 mt-1 font-bold">₹{stats.totalExpenses.toLocaleString()}</p>
                </div>
                <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                  <FileText className="w-5 h-5 text-blue-700" />
                </div>
              </div>
            </div>
          </div>
        )}

        // Recent Activity - Show for Summary and Tasks
        {(reportType === 'summary' || reportType === 'tasks') && (
          <div className="bg-white rounded-lg border border-gray-200 p-6 break-inside-avoid">
            <h3 className="text-gray-900 mb-4">Recent Activity Timeline</h3>

            <div className="space-y-4">
              {filteredTasks.length === 0 ? (
                <p className="text-sm text-gray-500">No recent activity.</p>
              ) : (
                filteredTasks.slice(0, 5).map((task, index) => (
                  <div key={task.id} className="flex items-start gap-3">
                    <div className="w-2 h-2 rounded-full bg-blue-500 mt-2"></div>
                    <div className="flex-1">
                      <p className="text-sm text-gray-900">{task.title}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {task.status} • {new Date(task.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                )))}
            </div>
          </div>
        )}
      </div>
      */ }


      {/* Detailed Tables Section */}
      <div className="mt-6 flex flex-col gap-6">

        {/* Task Management Table: Show for Summary or Tasks */}
        {(shouldShow('tasks')) && (
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <h3 className="text-gray-900 font-semibold">Task Management - Detailed Report</h3>
              <div className="flex items-center text-sm text-gray-600">
                <span className="mr-2">Rows per page:</span>
                <select
                  value={itemsPerPage}
                  onChange={(e) => {
                    setItemsPerPage(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="border border-gray-300 rounded px-2 py-1 focus:ring-blue-500 focus:border-blue-500 bg-white"
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-3 w-8"></th>
                    <th className="px-6 py-3">Task Title</th>
                    <th className="px-6 py-3">Checklist Template</th>
                    <th className="px-6 py-3">Priority</th>
                    <th className="px-6 py-3">Assigned To</th>
                    <th className="px-6 py-3">Assigned Role</th>
                    <th className="px-6 py-3">Created By</th>
                    <th className="px-6 py-3">Total Expense</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Due Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {tableFilteredTasks.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-6 py-4 text-center text-sm text-gray-500">
                        No tasks found for the selected period.
                      </td>
                    </tr>
                  ) : (
                    paginatedTasks.map((task) => (
                      <>
                        <tr
                          key={task.id}
                          className={`hover:bg-gray-50 cursor-pointer ${expandedTaskId === task.id ? 'bg-blue-50' : ''}`}
                          onClick={() => handleTaskExpand(task.id)}
                        >
                          <td className="px-6 py-4">
                            {expandedTaskId === task.id ? (
                              <ChevronUp className="w-4 h-4 text-gray-500" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-gray-500" />
                            )}
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-900 font-medium">{task.title}</td>
                          <td className="px-6 py-4 text-sm text-gray-700">{task.checklist_name || '-'}</td>
                          <td className="px-6 py-4 text-sm">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${task.priority === 'High' ? 'bg-red-100 text-red-800' :
                              task.priority === 'Medium' ? 'bg-orange-100 text-orange-800' :
                                'bg-green-100 text-green-800'
                              }`}>
                              {task.priority}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-700">{task.assignedTo || 'Unassigned'}</td>
                          <td className="px-6 py-4 text-sm text-gray-700">{task.assignedToRole || '-'}</td>
                          <td className="px-6 py-4 text-sm text-gray-700">{task.createdBy || '-'}</td>
                          <td className="px-6 py-4 text-sm text-gray-900 font-medium">₹{getTaskTotalExpense(task.id).toLocaleString()}</td>
                          <td className="px-6 py-4 text-sm">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${task.status === 'Completed' || task.status === 'ApprovedByAdmin' ? 'bg-green-100 text-green-800' :
                              task.status === 'InProgress' ? 'bg-blue-100 text-blue-800' :
                                'bg-yellow-100 text-yellow-800'
                              }`}>
                              {task.status === 'InProgress' ? 'In Progress' : task.status === 'ApprovedByAdmin' ? 'Approved by Admin' : task.status}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-700">
                            {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '-'}
                          </td>
                        </tr>
                        {/* Expanded Detail View */}
                        {expandedTaskId === task.id && (
                          <tr>
                            <td colSpan={10} className="px-0 py-0 bg-gray-50">
                              <div className="p-6 border-t border-gray-200">
                                {isLoadingDetails ? (
                                  <div className="flex justify-center py-4">
                                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
                                  </div>
                                ) : expandedTaskDetails ? (
                                  <div className="bg-white rounded-lg border border-gray-200 p-4">
                                    <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                                      <CheckSquare className="w-4 h-4 text-blue-500" />
                                      Checklist Details
                                    </h4>

                                    {(expandedTaskDetails.checklist_items && expandedTaskDetails.checklist_items.length > 0) ? (
                                      <div className="space-y-3">
                                        {expandedTaskDetails.checklist_items.map((item: any, idx: number) => (
                                          <div key={`${item.id}-${idx}`} className="flex items-center justify-between p-3 bg-gray-50 rounded border border-gray-100">
                                            <div className="flex items-center gap-3">
                                              <div className={`w-5 h-5 rounded border flex items-center justify-center ${item.completed ? 'bg-green-100 border-green-300' : 'bg-white border-gray-300'}`}>
                                                {item.completed && <div className="w-2.5 h-2.5 rounded-full bg-green-600"></div>}
                                              </div>
                                              <span className={`text-sm ${item.completed ? 'text-gray-900' : 'text-gray-600'}`}>{item.text}</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                              <span className="text-xs text-gray-500">Expense:</span>
                                              <span className="text-sm font-medium text-gray-900">
                                                {item.expenseAmount ? `₹${Number(item.expenseAmount).toLocaleString()}` : '-'}
                                              </span>
                                            </div>
                                          </div>
                                        ))}
                                        <div className="flex justify-end pt-2 border-t border-gray-200 mt-2">
                                          <p className="text-sm text-gray-600">
                                            Checklist Total: <span className="font-semibold text-gray-900">
                                              ₹{expandedTaskDetails.checklist_items.reduce((sum: number, i: any) => sum + (Number(i.expenseAmount) || 0), 0).toLocaleString()}
                                            </span>
                                          </p>
                                        </div>
                                      </div>
                                    ) : (
                                      <p className="text-sm text-gray-500 italic">No checklist items found for this task.</p>
                                    )}
                                  </div>
                                ) : (
                                  <p className="text-sm text-red-500">Failed to load task details.</p>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {tableFilteredTasks.length > 0 && (
              <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
                <p className="text-sm text-gray-600">
                  Showing <span className="font-medium">{(currentPage - 1) * itemsPerPage + 1}</span> to <span className="font-medium">{Math.min(currentPage * itemsPerPage, tableFilteredTasks.length)}</span> of <span className="font-medium">{tableFilteredTasks.length}</span> results
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1}
                    className="p-2 border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-sm text-gray-600">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                    disabled={currentPage === totalPages}
                    className="p-2 border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
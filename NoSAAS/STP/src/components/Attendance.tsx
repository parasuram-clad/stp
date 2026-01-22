import { useState, useEffect, useRef } from 'react';
import * as XLSX from 'xlsx';
import { User } from '../App';
import { AttendanceRecord, AttendanceIntegration } from '../utils/mockData';
import { attendanceService } from '../services/attendanceService';
import { Calendar, Clock, UserCheck, UserX, AlertCircle, Fingerprint, RefreshCw, Download, Filter, Search, MapPin } from 'lucide-react';

interface AttendanceProps {
  currentUser: User;
}

export default function Attendance({ currentUser }: AttendanceProps) {
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [integration, setIntegration] = useState<AttendanceIntegration | null>(null);

  // Helper to get local date string YYYY-MM-DD
  const getLocalDateStr = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  };

  const [startDate, setStartDate] = useState(getLocalDateStr());
  const [endDate, setEndDate] = useState(getLocalDateStr());
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [viewMode, setViewMode] = useState<'daily' | 'summary'>('daily');
  const [isLoading, setIsLoading] = useState(false);

  // Use refs to track current dates for async operations to avoid stale closures
  // const startDateRef = useRef(startDate);
  // const endDateRef = useRef(endDate);

  // useEffect(() => {
  //   startDateRef.current = startDate;
  //   endDateRef.current = endDate;
  // }, [startDate, endDate]);

  const fetchAttendance = async (start = startDate, end = endDate) => {
    setIsLoading(true);
    try {
      const data = await attendanceService.getAttendanceRecords({
        startDate: start,
        endDate: end
      });
      setAttendanceRecords(data);

      // Mock integration status for now as backend doesn't support it yet
      setIntegration({
        status: 'Connected',
        lastSync: new Date().toISOString(),
        deviceType: 'Biometric',
        connectedDevices: 1,
        syncFrequency: 'Real-time'
      });
    } catch (error) {
      console.error('Failed to fetch attendance:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAttendance(startDate, endDate);
  }, [startDate, endDate]);

  useEffect(() => {
    if (viewMode === 'daily') {
      const today = getLocalDateStr();
      setStartDate(today);
      setEndDate(today);
    }
  }, [viewMode]);

  useEffect(() => {
    handleSync();
  }, [])
  const handleSync = async () => {
    setIsSyncing(true);
    try {
      await attendanceService.syncBiometrics();
      await fetchAttendance(startDate, endDate);
    } catch (error) {
      const errorData = (error as any).response?.data || error;
      console.error('Sync failed:', errorData);
    } finally {
      setIsSyncing(false);
    }
  };

  // Auto-sync every 10 minutes
  // useEffect(() => {
  //   const interval = setInterval(() => {
  //     handleSync();
  //   }, 10 * 60 * 1000);
  //   return () => clearInterval(interval);
  // }, [startDate, endDate]);

  // Filter records
  const filteredRecords = attendanceRecords.filter(record => {
    const matchesSearch = record.userName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      record.userRole.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' || record.status === filterStatus;

    return matchesSearch && matchesStatus;
  });

  const handleExport = () => {
    // 1. Determine Filename and Date Range
    let filename = '';

    if (viewMode === 'daily') {
      const today = getLocalDateStr(); // YYYY-MM-DD
      const [year, month, day] = today.split('-');
      const formattedDate = `${month}/${day}/${year}`;
      filename = `Daily view_${formattedDate}`;
    } else {
      // Summary mode
      const [startYear, startMonth, startDay] = startDate.split('-');
      const [endYear, endMonth, endDay] = endDate.split('-');
      const formattedStart = `${startMonth}/${startDay}/${startYear}`;
      const formattedEnd = `${endMonth}/${endDay}/${endYear}`;
      filename = `Summary_${formattedStart}-${formattedEnd}`;
    }

    // 2. Use filtered records directly (matches UI)
    const recordsToExport = filteredRecords;

    // 3. Format Data for Excel
    const dataForExcel = recordsToExport.map(record => ({
      'Employee Name': record.userName,
      'Role': record.userRole,
      'Date': record.date,
      'Check In': record.checkIn ? new Date(record.checkIn).toLocaleTimeString() : '-',
      'Check Out': record.checkOut ? new Date(record.checkOut).toLocaleTimeString() : '-',
      'Status': record.status,
      'Work Hours': record.workHours || 0,
      'Location': record.location || '-',
      'Device ID': record.deviceId || '-',
      'Notes': record.notes || '-'
    }));

    // 4. Generate and Download
    const worksheet = XLSX.utils.json_to_sheet(dataForExcel);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Attendance');
    XLSX.writeFile(workbook, `${filename}.xlsx`);
  };

  // Calculate statistics
  const stats = {
    totalEmployees: new Set(attendanceRecords.map(r => r.userId)).size,
    presentToday: attendanceRecords.filter(r => r.date === getLocalDateStr() && r.status === 'Present').length,
    lateToday: attendanceRecords.filter(r => r.date === getLocalDateStr() && r.status === 'Late').length,
    absentToday: attendanceRecords.filter(r => r.date === getLocalDateStr() && r.status === 'Absent').length,
    onLeaveToday: attendanceRecords.filter(r => r.date === getLocalDateStr() && r.status === 'OnLeave').length,
    avgWorkHours: attendanceRecords
      .filter(r => r.workHours)
      .reduce((sum, r) => sum + (r.workHours || 0), 0) /
      (attendanceRecords.filter(r => r.workHours).length || 1)
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Present':
        return 'text-green-400 bg-green-500/10 border border-green-500/20';
      case 'Late':
        return 'text-yellow-400 bg-yellow-500/10 border border-yellow-500/20';
      case 'Absent':
        return 'text-red-400 bg-red-500/10 border border-red-500/20';
      case 'HalfDay':
        return 'text-orange-400 bg-orange-500/10 border border-orange-500/20';
      case 'OnLeave':
        return 'text-blue-400 bg-blue-500/10 border border-blue-500/20';
      default:
        return 'text-gray-400 bg-gray-500/10 border border-gray-500/20';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'Present':
      case 'Late':
      case 'HalfDay':
        return <UserCheck className="w-4 h-4" />;
      case 'Absent':
        return <UserX className="w-4 h-4" />;
      case 'OnLeave':
        return <Calendar className="w-4 h-4" />;
      default:
        return <AlertCircle className="w-4 h-4" />;
    }
  };

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const calculateDuration = (checkIn: string, checkOut?: string) => {
    if (!checkOut) return 'In Progress';
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    const hours = ((end.getTime() - start.getTime()) / (1000 * 60 * 60)).toFixed(1);
    return `${hours} hrs`;
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-gray-100">Attendance Monitoring</h2>
          <p className="text-gray-400 mt-1">Biometric integration & tracking system</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={handleSync}
            disabled={isSyncing}
            className="flex items-center gap-2 px-4 py-2 border border-white/20 text-gray-300 rounded-lg hover:bg-white/5 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Syncing...' : 'Sync Now'}
          </button>
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#ff6b35] to-[#ff8c5a] text-white rounded-lg hover:shadow-lg hover:shadow-[#ff6b35]/20 transition-all"
          >
            <Download className="w-4 h-4" />
            Export Report
          </button>
        </div>
      </div>

      {/* Integration Status */}
      {integration && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-[#1a1f2e] p-6 rounded-lg border border-white/10">
            <div className="flex items-center justify-between mb-2">
              <p className="text-gray-400 text-sm">Device Type</p>
              <Fingerprint className="w-5 h-5 text-[#ff6b35]" />
            </div>
            <p className="text-gray-100">{integration.deviceType}</p>
            <p className="text-xs text-gray-500 mt-1">{integration.connectedDevices} device</p>
          </div>

          <div className="bg-[#1a1f2e] p-6 rounded-lg border border-white/10">
            <div className="flex items-center justify-between mb-2">
              <p className="text-gray-400 text-sm">Connection Status</p>
              <div className={`w-2 h-2 rounded-full ${integration.status === 'Connected' ? 'bg-green-500' : 'bg-red-500'
                }`}></div>
            </div>
            <p className={`${integration.status === 'Connected' ? 'text-green-400' : 'text-red-400'
              }`}>{integration.status}</p>
            <p className="text-xs text-gray-500 mt-1">Last: {new Date(integration.lastSync).toLocaleTimeString()}</p>
          </div>

          <div className="bg-[#1a1f2e] p-6 rounded-lg border border-white/10">
            <div className="flex items-center justify-between mb-2">
              <p className="text-gray-400 text-sm">Sync Frequency</p>
              <Clock className="w-5 h-5 text-blue-500" />
            </div>
            <p className="text-gray-100">{integration.syncFrequency}</p>
            <p className="text-xs text-gray-500 mt-1">Auto-sync enabled</p>
          </div>

          <div className="bg-[#1a1f2e] p-6 rounded-lg border border-white/10">
            <div className="flex items-center justify-between mb-2">
              <p className="text-gray-400 text-sm">Location</p>
              <MapPin className="w-5 h-5 text-purple-500" />
            </div>
            <p className="text-gray-100">STP Unit - A</p>
            <p className="text-xs text-gray-500 mt-1">Primary location</p>
          </div>
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-gradient-to-br from-[#1a1f2e] to-[#252b3b] p-6 rounded-lg border border-blue-500/20">
          <div className="flex items-center justify-between mb-2">
            <p className="text-blue-400 text-sm">Total Employees</p>
            <UserCheck className="w-5 h-5 text-blue-500" />
          </div>
          <p className="text-blue-100">{stats.totalEmployees}</p>
          <p className="text-xs text-blue-500/70 mt-1">Active staff</p>
        </div>

        <div className="bg-gradient-to-br from-[#1a1f2e] to-[#252b3b] p-6 rounded-lg border border-green-500/20">
          <div className="flex items-center justify-between mb-2">
            <p className="text-green-400 text-sm">Present Today</p>
            <UserCheck className="w-5 h-5 text-green-500" />
          </div>
          <p className="text-green-100">{stats.presentToday}</p>
          <p className="text-xs text-green-500/70 mt-1">On duty</p>
        </div>

        <div className="bg-gradient-to-br from-[#1a1f2e] to-[#252b3b] p-6 rounded-lg border border-purple-500/20">
          <div className="flex items-center justify-between mb-2">
            <p className="text-purple-400 text-sm">Avg Hours</p>
            <Clock className="w-5 h-5 text-purple-500" />
          </div>
          <p className="text-purple-100">{stats.avgWorkHours.toFixed(1)}</p>
          <p className="text-xs text-purple-500/70 mt-1">Per day</p>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-[#1a1f2e] rounded-lg border border-white/10 p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <div>
            <div className="flex gap-2">
              <button
                onClick={() => setViewMode('daily')}
                className={`flex-1 px-4 py-2 rounded-lg transition-colors ${viewMode === 'daily'
                  ? 'bg-gradient-to-r from-[#ff6b35] to-[#ff8c5a] text-white'
                  : 'border border-white/20 text-gray-400 hover:bg-white/5'
                  }`}
              >
                Daily View
              </button>
              <button
                onClick={() => setViewMode('summary')}
                className={`flex-1 px-4 py-2 rounded-lg transition-colors ${viewMode === 'summary'
                  ? 'bg-gradient-to-r from-[#ff6b35] to-[#ff8c5a] text-white'
                  : 'border border-white/20 text-gray-400 hover:bg-white/5'
                  }`}
              >
                Summary
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search employees..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-[#252b3b] border border-white/10 text-gray-200 rounded-lg focus:ring-2 focus:ring-[#ff6b35] focus:border-transparent placeholder:text-gray-500"
            />
          </div>

          <div>
            {viewMode === 'daily' ? (
              <div className="flex gap-2">
                <input
                  type="date"
                  value={startDate}
                  disabled={true}
                  className="w-full px-4 py-2 bg-[#252b3b] border border-white/10 text-gray-500 rounded-lg cursor-not-allowed"
                />
              </div>
            ) : (
              <div className="flex gap-2 text-sm">
                <div className="relative flex-1">
                  <input
                    type="date"
                    value={startDate}
                    max={endDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-4 py-2 bg-[#252b3b] border border-white/10 text-gray-200 rounded-lg focus:ring-2 focus:ring-[#ff6b35] focus:border-transparent"
                  />
                </div>
                <div className="relative flex-1">
                  <input
                    type="date"
                    value={endDate}
                    max={getLocalDateStr()}
                    onChange={(e) => {
                      const newEndDate = e.target.value;
                      setEndDate(newEndDate);
                      if (newEndDate < startDate) {
                        setStartDate(newEndDate);
                      }
                    }}
                    className="w-full px-4 py-2 bg-[#252b3b] border border-white/10 text-gray-200 rounded-lg focus:ring-2 focus:ring-[#ff6b35] focus:border-transparent"
                  />
                </div>
              </div>
            )}
          </div>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-4 py-2 bg-[#252b3b] border border-white/10 text-gray-200 rounded-lg focus:ring-2 focus:ring-[#ff6b35] focus:border-transparent"
          >
            <option value="all">All Status</option>
            <option value="Present">Present</option>
            <option value="HalfDay">Half Day</option>
          </select>
        </div>
      </div>

      {/* Attendance Records */}
      <div className="bg-[#1a1f2e] rounded-lg border border-white/10 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-[#252b3b] border-b border-white/10">
              <tr>
                <th className="px-6 py-3 text-left text-xs text-gray-400">Employee</th>
                <th className="px-6 py-3 text-left text-xs text-gray-400">Date</th>
                <th className="px-6 py-3 text-left text-xs text-gray-400">Check In</th>
                <th className="px-6 py-3 text-left text-xs text-gray-400">Check Out</th>
                <th className="px-6 py-3 text-left text-xs text-gray-400">Duration</th>
                <th className="px-6 py-3 text-left text-xs text-gray-400">Status</th>
                <th className="px-6 py-3 text-left text-xs text-gray-400">Device</th>
                <th className="px-6 py-3 text-left text-xs text-gray-400">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-gray-400">
                    <div className="flex justify-center mb-2">
                      <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-blue-500"></div>
                    </div>
                    Loading attendance records...
                  </td>
                </tr>
              ) : (
                filteredRecords.map(record => (
                  <tr key={`${record.userId}-${record.date}`} className="hover:bg-white/5 transition-colors">
                    <td className="px-6 py-4">
                      <div>
                        <p className="text-sm text-gray-200">{record.userName}</p>
                        <p className="text-xs text-gray-500">{record.userRole}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-sm text-gray-300">
                        {new Date(record.date).toLocaleDateString()}
                      </p>
                    </td>
                    <td className="px-6 py-4">
                      {record.checkIn ? (
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-gray-500" />
                          <p className="text-sm text-gray-300">{formatTime(record.checkIn)}</p>
                        </div>
                      ) : (
                        <span className="text-sm text-gray-500">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {record.checkOut ? (
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-gray-500" />
                          <p className="text-sm text-gray-300">{formatTime(record.checkOut)}</p>
                        </div>
                      ) : (
                        <span className="text-sm text-gray-500">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-sm text-gray-300">
                        {record.checkIn ? calculateDuration(record.checkIn, record.checkOut) : '-'}
                      </p>
                    </td>
                    <td className="px-6 py-4">
                      {record.status ? (
                        <span className={`inline-flex items-center gap-2 px-3 py-1 rounded text-sm ${getStatusColor(record.status)}`}>
                          {getStatusIcon(record.status)}
                          {record.status === 'HalfDay' ? 'Half Day' : record.status === 'OnLeave' ? 'On Leave' : record.status}
                        </span>
                      ) : (
                        <span className="text-sm text-gray-500">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {record.deviceId ? (
                        <div className="flex items-center gap-2">
                          <Fingerprint className="w-4 h-4 text-[#ff6b35]" />
                          <p className="text-sm text-gray-400">{record.deviceId}</p>
                        </div>
                      ) : (
                        <p className="text-sm text-gray-500">-</p>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-sm text-gray-400 max-w-xs truncate">
                        {record.notes || '-'}
                      </p>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {!isLoading && filteredRecords.length === 0 && (
            <div className="text-center py-12">
              <UserX className="w-12 h-12 text-gray-500 mx-auto mb-3" />
              <p className="text-gray-400">No attendance records found</p>
              <p className="text-gray-500 text-sm mt-1">Try adjusting your filters</p>
            </div>
          )}
        </div>
      </div>

      {/* Integration Info */}
      <div className="mt-6 bg-[#1a1f2e] rounded-lg border border-white/10 p-6">
        <h3 className="text-gray-100 mb-4">Biometric Integration Information</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded bg-[#ff6b35]/20 flex items-center justify-center flex-shrink-0">
              <Fingerprint className="w-4 h-4 text-[#ff6b35]" />
            </div>
            <div>
              <p className="text-gray-200">Real-time Sync</p>
              <p className="text-gray-400 mt-1">Attendance data is automatically synced from biometric devices in real-time for accurate tracking.</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded bg-blue-500/20 flex items-center justify-center flex-shrink-0">
              <MapPin className="w-4 h-4 text-blue-500" />
            </div>
            <div>
              <p className="text-gray-200">Location Tracking</p>
              <p className="text-gray-400 mt-1">Each check-in/out is tagged with device location for multi-site attendance management.</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded bg-green-500/20 flex items-center justify-center flex-shrink-0">
              <UserCheck className="w-4 h-4 text-green-500" />
            </div>
            <div>
              <p className="text-gray-200">Automated Reports</p>
              <p className="text-gray-400 mt-1">Generate daily, weekly, or monthly attendance reports with export options.</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded bg-purple-500/20 flex items-center justify-center flex-shrink-0">
              <Clock className="w-4 h-4 text-purple-500" />
            </div>
            <div>
              <p className="text-gray-200">Work Hours Analytics</p>
              <p className="text-gray-400 mt-1">Track actual work hours and overtime with detailed time-in/time-out logs.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

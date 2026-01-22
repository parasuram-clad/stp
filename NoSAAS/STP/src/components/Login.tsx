import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Factory, User, Lock, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { User as UserType } from '../App';

interface LoginProps {
  onLogin: (user: UserType) => void;
}

import { authService } from '../services/authService';



export default function Login({ onLogin }: LoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isResetRequired, setIsResetRequired] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [isVerifyingOTP, setIsVerifyingOTP] = useState(false);
  const [isSettingNewPassword, setIsSettingNewPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [tempPassword, setTempPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await authService.login(email, password);
      if (response.success) {
        if (response.data.user.resetRequired) {
          setIsResetRequired(true);
          setTempPassword(password);
          setError('');
        } else {
          localStorage.setItem('token', response.data.token);
          localStorage.setItem('refreshToken', response.data.refreshToken);
          localStorage.setItem('user', JSON.stringify(response.data.user));
          onLogin(response.data.user);
        }
      } else {
        setError(response.message || 'Login failed');
      }
    } catch (err: any) {
      console.error('Login error:', err);
      if (err.code === 'ERR_NETWORK') {
        setError('Connection refused: Backend server is not running on port 5000');
      } else {
        setError(err.response?.data?.message || 'Invalid email or password');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setIsLoading(true);
    try {
      const response = await authService.resetPasswordFirstTime(email, tempPassword, newPassword);
      if (response.success) {
        setResetSuccess('Password reset successful! Please login with your new password.');
        setIsResetRequired(false);
        setPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        setError(response.message || 'Password reset failed');
      }
    } catch (err: any) {
      console.error('Reset error:', err);
      setError(err.response?.data?.message || 'Error resetting password');
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await authService.forgotPassword(email);
      if (response.success) {
        setIsVerifyingOTP(true);
        setIsForgotPassword(false);
        setResetSuccess('OTP has been sent to your email.');
      } else {
        setError(response.message || 'Error requesting OTP');
      }
    } catch (err: any) {
      console.error('Forgot password error:', err);
      setError(err.response?.data?.message || 'Error requesting OTP');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOTPVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await authService.verifyOTP(email, otp);
      if (response.success) {
        setIsVerifyingOTP(false);
        setIsSettingNewPassword(true);
        setResetSuccess(''); // Clear "OTP sent" message
      } else {
        setError(response.message || 'OTP verification failed');
      }
    } catch (err: any) {
      console.error('OTP verify error:', err);
      setError(err.response?.data?.message || 'Error verifying OTP');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setIsLoading(true);
    try {
      const response = await authService.verifyOTPReset(email, otp, newPassword);
      if (response.success) {
        setResetSuccess('Password reset successful! Please login with your new password.');
        setIsSettingNewPassword(false);
        setOtp('');
        setPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        setError(response.message || 'Password reset failed');
      }
    } catch (err: any) {
      console.error('Reset error:', err);
      setError(err.response?.data?.message || 'Error resetting password');
    } finally {
      setIsLoading(false);
    }
  };



  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0f1419] via-[#1a1f2e] to-[#0f1419] flex items-center justify-center p-6">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-5">
        <div className="absolute inset-0" style={{
          backgroundImage: `repeating-linear-gradient(
            0deg,
            transparent,
            transparent 2px,
            rgba(255, 107, 53, 0.1) 2px,
            rgba(255, 107, 53, 0.1) 4px
          ),
          repeating-linear-gradient(
            90deg,
            transparent,
            transparent 2px,
            rgba(255, 107, 53, 0.1) 2px,
            rgba(255, 107, 53, 0.1) 4px
          )`
        }}></div>
      </div>

      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-2 gap-8 relative z-10">
        {/* Left Side - Branding */}
        <div className="hidden lg:flex flex-col justify-center">
          <div className="mb-8">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-16 h-16 bg-gradient-to-br from-[#ff6b35] to-[#ff8c5a] rounded-xl flex items-center justify-center shadow-2xl shadow-[#ff6b35]/40">
                <Factory className="w-10 h-10 text-white" />
              </div>
              <div>
                <h1 className="text-gray-100">STP O&M Management</h1>
                <p className="text-gray-400">Sewage Treatment Plant Operations</p>
              </div>
            </div>

            <div className="space-y-6 mt-12">
              <div className="flex items-start gap-4 p-4 bg-[#1a1f2e]/50 rounded-lg border border-white/10">
                <div className="w-10 h-10 rounded-lg bg-[#ff6b35]/20 flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5 text-[#ff6b35]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-gray-200 mb-1">Task Management</h3>
                  <p className="text-gray-400 text-sm">Track maintenance activities and recurring tasks</p>
                </div>
              </div>

              <div className="flex items-start gap-4 p-4 bg-[#1a1f2e]/50 rounded-lg border border-white/10">
                <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-gray-200 mb-1">Attendance Tracking</h3>
                  <p className="text-gray-400 text-sm">Biometric integration for workforce management</p>
                </div>
              </div>

              <div className="flex items-start gap-4 p-4 bg-[#1a1f2e]/50 rounded-lg border border-white/10">
                <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-gray-200 mb-1">SCADA Integration</h3>
                  <p className="text-gray-400 text-sm">Real-time monitoring and data synchronization</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side - Login Form */}
        <div className="flex items-center justify-center">
          <div className="w-full max-w-md">
            <div className="bg-[#1a1f2e] rounded-2xl border border-white/10 shadow-2xl overflow-hidden">
              {/* Header */}
              <div className="p-8 border-b border-white/10 bg-gradient-to-br from-[#1e2432] to-[#1a1f2e]">
                <div className="flex items-center gap-3 mb-2 lg:hidden">
                  <div className="w-12 h-12 bg-gradient-to-br from-[#ff6b35] to-[#ff8c5a] rounded-lg flex items-center justify-center shadow-lg shadow-[#ff6b35]/20">
                    <Factory className="w-7 h-7 text-white" />
                  </div>
                  <div>
                    <h2 className="text-gray-100">STP O&M</h2>
                    <p className="text-xs text-gray-400">Management System</p>
                  </div>
                </div>
                <h2 className="text-gray-100 mt-4 lg:mt-0">Control Center Login</h2>
                <p className="text-gray-400 mt-1">Access your operations dashboard</p>
              </div>

              {/* Form */}
              {isResetRequired ? (
                <form onSubmit={handleResetSubmit} className="p-8">
                  {/* ... existing reset password form ... */}
                  <div className="mb-6 p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg flex items-start gap-3">
                    <Lock className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-blue-400 text-sm">First-time login: Please set a new password for your account.</p>
                    </div>
                  </div>

                  {error && (
                    <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-lg flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-red-400 text-sm">{error}</p>
                      </div>
                    </div>
                  )}

                  <div className="space-y-5">
                    <div>
                      <label className="block text-sm text-gray-300 mb-2">New Password</label>
                      <div className="relative">
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                        <input
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full pl-12 pr-4 py-3 bg-[#252b3b] border border-white/10 text-gray-200 rounded-lg focus:ring-2 focus:ring-[#ff6b35] focus:border-transparent placeholder:text-gray-500 transition-all"
                          placeholder="Enter new password"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm text-gray-300 mb-2">Confirm New Password</label>
                      <div className="relative">
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                        <input
                          type="password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full pl-12 pr-4 py-3 bg-[#252b3b] border border-white/10 text-gray-200 rounded-lg focus:ring-2 focus:ring-[#ff6b35] focus:border-transparent placeholder:text-gray-500 transition-all"
                          placeholder="Confirm new password"
                          required
                        />
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setIsResetRequired(false)}
                        className="flex-1 py-3 bg-[#252b3b] border border-white/10 text-gray-300 rounded-lg hover:bg-white/5 transition-all"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isLoading}
                        className="flex-[2] py-3 bg-gradient-to-r from-[#ff6b35] to-[#ff8c5a] text-white rounded-lg hover:shadow-xl hover:shadow-[#ff6b35]/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isLoading ? 'Updating...' : 'Set Password'}
                      </button>
                    </div>
                  </div>
                </form>
              ) : isForgotPassword ? (
                <form onSubmit={handleForgotPasswordSubmit} className="p-8">
                  <div className="mb-6">
                    <h3 className="text-gray-100 text-lg mb-1">Forgot Password?</h3>
                    <p className="text-gray-400 text-sm">Enter your email and we'll send you an OTP to reset your password.</p>
                  </div>

                  {error && (
                    <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-lg flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-red-400 text-sm">{error}</p>
                      </div>
                    </div>
                  )}

                  <div className="space-y-5">
                    <div>
                      <label htmlFor="reset-email" className="block text-sm text-gray-300 mb-2">
                        Email Address
                      </label>
                      <div className="relative">
                        <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                        <input
                          id="reset-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full pl-12 pr-4 py-3 bg-[#252b3b] border border-white/10 text-gray-200 rounded-lg focus:ring-2 focus:ring-[#ff6b35] focus:border-transparent placeholder:text-gray-500 transition-all"
                          placeholder="Enter your email"
                          required
                        />
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setIsForgotPassword(false)}
                        className="flex-1 py-3 bg-[#252b3b] border border-white/10 text-gray-300 rounded-lg hover:bg-white/5 transition-all"
                      >
                        Back
                      </button>
                      <button
                        type="submit"
                        disabled={isLoading}
                        className="flex-[2] py-3 bg-gradient-to-r from-[#ff6b35] to-[#ff8c5a] text-white rounded-lg hover:shadow-xl hover:shadow-[#ff6b35]/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isLoading ? 'Sending...' : 'Send OTP'}
                      </button>
                    </div>
                  </div>
                </form>
              ) : isVerifyingOTP ? (
                <form onSubmit={handleOTPVerifySubmit} className="p-8">
                  <div className="mb-6">
                    <h3 className="text-gray-100 text-lg mb-1">Verify OTP</h3>
                    <p className="text-gray-400 text-sm">Please enter the 6-digit code sent to <b>{email}</b></p>
                  </div>

                  {error && (
                    <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-lg flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-red-400 text-sm">{error}</p>
                      </div>
                    </div>
                  )}

                  {resetSuccess && (
                    <div className="mb-6 p-4 bg-green-500/10 border border-green-500/20 rounded-lg flex items-start gap-3">
                      <svg className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      <div>
                        <p className="text-green-400 text-sm">{resetSuccess}</p>
                      </div>
                    </div>
                  )}

                  <div className="space-y-5">
                    <div>
                      <label htmlFor="otp" className="block text-sm text-gray-300 mb-2">OTP Code</label>
                      <input
                        id="otp"
                        type="text"
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        className="w-full px-4 py-3 bg-[#252b3b] border border-white/10 text-gray-200 rounded-lg focus:ring-2 focus:ring-[#ff6b35] focus:border-transparent text-center text-2xl tracking-[0.5em] font-bold placeholder:text-gray-600 transition-all"
                        placeholder="000000"
                        maxLength={6}
                        required
                      />
                    </div>

                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setIsVerifyingOTP(false)}
                        className="flex-1 py-3 bg-[#252b3b] border border-white/10 text-gray-300 rounded-lg hover:bg-white/5 transition-all"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isLoading}
                        className="flex-[2] py-3 bg-gradient-to-r from-[#ff6b35] to-[#ff8c5a] text-white rounded-lg hover:shadow-xl hover:shadow-[#ff6b35]/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isLoading ? 'Verifying...' : 'Verify OTP'}
                      </button>
                    </div>
                  </div>
                </form>
              ) : isSettingNewPassword ? (
                <form onSubmit={handlePasswordResetSubmit} className="p-8">
                  <div className="mb-6">
                    <h3 className="text-gray-100 text-lg mb-1">Set New Password</h3>
                    <p className="text-gray-400 text-sm">Create a strong password for your account.</p>
                  </div>

                  {error && (
                    <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-lg flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-red-400 text-sm">{error}</p>
                      </div>
                    </div>
                  )}

                  <div className="space-y-5">
                    <div>
                      <label className="block text-sm text-gray-300 mb-2">New Password</label>
                      <div className="relative">
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                        <input
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full pl-12 pr-4 py-3 bg-[#252b3b] border border-white/10 text-gray-200 rounded-lg focus:ring-2 focus:ring-[#ff6b35] focus:border-transparent placeholder:text-gray-500 transition-all"
                          placeholder="Enter new password"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm text-gray-300 mb-2">Confirm New Password</label>
                      <div className="relative">
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                        <input
                          type="password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full pl-12 pr-4 py-3 bg-[#252b3b] border border-white/10 text-gray-200 rounded-lg focus:ring-2 focus:ring-[#ff6b35] focus:border-transparent placeholder:text-gray-500 transition-all"
                          placeholder="Confirm new password"
                          required
                        />
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setIsSettingNewPassword(false)}
                        className="flex-1 py-3 bg-[#252b3b] border border-white/10 text-gray-300 rounded-lg hover:bg-white/5 transition-all"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isLoading}
                        className="flex-[2] py-3 bg-gradient-to-r from-[#ff6b35] to-[#ff8c5a] text-white rounded-lg hover:shadow-xl hover:shadow-[#ff6b35]/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isLoading ? 'Updating...' : 'Update Password'}
                      </button>
                    </div>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleSubmit} className="p-8">
                  {/* ... existing sign in form ... */}
                  {error && (
                    <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-lg flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-red-400 text-sm">{error}</p>
                      </div>
                    </div>
                  )}

                  {resetSuccess && (
                    <div className="mb-6 p-4 bg-green-500/10 border border-green-500/20 rounded-lg flex items-start gap-3">
                      <svg className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      <div>
                        <p className="text-green-400 text-sm">{resetSuccess}</p>
                      </div>
                    </div>
                  )}

                  <div className="space-y-5">
                    {/* Email Field */}
                    <div>
                      <label htmlFor="email" className="block text-sm text-gray-300 mb-2">
                        Email Address
                      </label>
                      <div className="relative">
                        <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                        <input
                          id="email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full pl-12 pr-4 py-3 bg-[#252b3b] border border-white/10 text-gray-200 rounded-lg focus:ring-2 focus:ring-[#ff6b35] focus:border-transparent placeholder:text-gray-500 transition-all"
                          placeholder="Enter your email"
                          required
                        />
                      </div>
                    </div>

                    {/* Password Field */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label htmlFor="password" className="block text-sm text-gray-300">
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => { setIsForgotPassword(true); setError(''); setResetSuccess(''); }}
                          className="text-xs text-[#ff6b35] hover:text-[#ff8c5a] transition-colors"
                        >
                          Forgot Password?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                        <input
                          id="password"
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full pl-12 pr-12 py-3 bg-[#252b3b] border border-white/10 text-gray-200 rounded-lg focus:ring-2 focus:ring-[#ff6b35] focus:border-transparent placeholder:text-gray-500 transition-all"
                          placeholder="Enter your password"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition-colors"
                        >
                          {showPassword ? (
                            <EyeOff className="w-5 h-5" />
                          ) : (
                            <Eye className="w-5 h-5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Login Button */}
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-3 bg-gradient-to-r from-[#ff6b35] to-[#ff8c5a] text-white rounded-lg hover:shadow-xl hover:shadow-[#ff6b35]/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isLoading ? (
                        <span className="flex items-center justify-center gap-2">
                          <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                          </svg>
                          Authenticating...
                        </span>
                      ) : (
                        'Sign In'
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Footer Info */}
            <div className="mt-6 text-center">
              <p className="text-gray-500 text-sm">
                Secure access to STP operations and maintenance systems
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

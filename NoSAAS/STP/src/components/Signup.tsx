import { useState } from 'react';
import { Factory, User, Lock, AlertCircle, Eye, EyeOff, Mail } from 'lucide-react';
import { User as UserType } from '../App';
import { authService } from '../services/authService';
import { Link } from 'react-router-dom';

interface SignupProps {
    onLogin: (user: UserType) => void;
}

export default function Signup({ onLogin }: SignupProps) {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);

        try {
            const response = await authService.signup(name, email, password);
            if (response.success) {
                localStorage.setItem('token', response.data.token);
                localStorage.setItem('refreshToken', response.data.refreshToken);
                localStorage.setItem('user', JSON.stringify(response.data.user));
                onLogin(response.data.user);
            } else {
                setError(response.message || 'Signup failed');
            }
        } catch (err: any) {
            console.error('Signup error:', err);
            setError(err.response?.data?.message || 'Error creating account');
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
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                                    </svg>
                                </div>
                                <div>
                                    <h3 className="text-gray-200 mb-1">Create Account</h3>
                                    <p className="text-gray-400 text-sm">Join the operations team and manage your tasks efficiently</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Side - Signup Form */}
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
                                <h2 className="text-gray-100 mt-4 lg:mt-0">Create Account</h2>
                                <p className="text-gray-400 mt-1">Sign up to access the dashboard</p>
                            </div>

                            {/* Form */}
                            <form onSubmit={handleSubmit} className="p-8">
                                {error && (
                                    <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-lg flex items-start gap-3">
                                        <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                                        <div>
                                            <p className="text-red-400 text-sm">{error}</p>
                                        </div>
                                    </div>
                                )}

                                <div className="space-y-5">
                                    {/* Name Field */}
                                    <div>
                                        <label htmlFor="name" className="block text-sm text-gray-300 mb-2">
                                            Full Name
                                        </label>
                                        <div className="relative">
                                            <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                                            <input
                                                id="name"
                                                type="text"
                                                value={name}
                                                onChange={(e) => setName(e.target.value)}
                                                className="w-full pl-12 pr-4 py-3 bg-[#252b3b] border border-white/10 text-gray-200 rounded-lg focus:ring-2 focus:ring-[#ff6b35] focus:border-transparent placeholder:text-gray-500 transition-all"
                                                placeholder="Enter your full name"
                                                required
                                            />
                                        </div>
                                    </div>

                                    {/* Email Field */}
                                    <div>
                                        <label htmlFor="email" className="block text-sm text-gray-300 mb-2">
                                            Email Address
                                        </label>
                                        <div className="relative">
                                            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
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
                                        <label htmlFor="password" className="block text-sm text-gray-300 mb-2">
                                            Password
                                        </label>
                                        <div className="relative">
                                            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                                            <input
                                                id="password"
                                                type={showPassword ? 'text' : 'password'}
                                                value={password}
                                                onChange={(e) => setPassword(e.target.value)}
                                                className="w-full pl-12 pr-12 py-3 bg-[#252b3b] border border-white/10 text-gray-200 rounded-lg focus:ring-2 focus:ring-[#ff6b35] focus:border-transparent placeholder:text-gray-500 transition-all"
                                                placeholder="Create a password"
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

                                    {/* Signup Button */}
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
                                                Creating Account...
                                            </span>
                                        ) : (
                                            'Create Account'
                                        )}
                                    </button>
                                </div>
                            </form>

                            {/* Login Link */}
                            <div className="px-8 pb-8 text-center">
                                <p className="text-gray-400 text-sm">
                                    Already have an account?{' '}
                                    <Link to="/login" className="text-[#ff6b35] hover:text-[#ff8c5a] transition-colors">
                                        Sign In
                                    </Link>
                                </p>
                            </div>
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

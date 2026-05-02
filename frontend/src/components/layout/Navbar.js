import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FaHome, FaSearch, FaPlus, FaUser, FaSignInAlt, FaSignOutAlt, FaBell, FaCoins, FaBars, FaTimes, FaExchangeAlt } from 'react-icons/fa';
import useAuthStore from '../../store/useAuthStore';

function Navbar() {
  const { isAuthenticated, user, logout } = useAuthStore();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
    setIsMenuOpen(false);
  };

  return (
    <nav className="bg-white shadow-sm border-b border-secondary-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-10 h-10 gradient-bg rounded-lg flex items-center justify-center">
              <FaExchangeAlt className="text-white text-lg" />
            </div>
            <span className="text-xl font-bold gradient-text hidden sm:block">
              技能交换平台
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2 text-secondary-600 hover:text-primary-600 transition-colors">
              <FaHome className="text-sm" />
              <span>首页</span>
            </Link>
            
            <Link to="/skills" className="flex items-center gap-2 text-secondary-600 hover:text-primary-600 transition-colors">
              <FaSearch className="text-sm" />
              <span>技能</span>
            </Link>
            
            <Link to="/requests" className="flex items-center gap-2 text-secondary-600 hover:text-primary-600 transition-colors">
              <FaSearch className="text-sm" />
              <span>需求</span>
            </Link>

            {isAuthenticated && (
              <>
                <Link to="/matching" className="flex items-center gap-2 text-secondary-600 hover:text-primary-600 transition-colors">
                  <FaSearch className="text-sm" />
                  <span>智能匹配</span>
                </Link>
                
                <Link to="/requests/create" className="flex items-center gap-2 btn-outline py-1.5">
                  <FaPlus className="text-sm" />
                  <span>发布需求</span>
                </Link>
              </>
            )}
          </div>

          <div className="hidden md:flex items-center gap-4">
            {isAuthenticated ? (
              <>
                <button 
                  onClick={() => setShowNotifications(!showNotifications)}
                  className="relative text-secondary-600 hover:text-primary-600 transition-colors"
                >
                  <FaBell className="text-lg" />
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-white text-xs flex items-center justify-center">
                    0
                  </span>
                </button>
                
                <Link to="/my-credits" className="flex items-center gap-1 text-secondary-600 hover:text-primary-600 transition-colors">
                  <FaCoins className="text-yellow-500" />
                  <span className="font-medium">{user?.available_credits || 0}</span>
                </Link>
                
                <div className="flex items-center gap-3">
                  <Link 
                    to="/profile"
                    className="flex items-center gap-2 hover:opacity-80"
                  >
                    <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center">
                      {user?.avatar_url ? (
                        <img 
                          src={user.avatar_url} 
                          alt={user.username}
                          className="w-8 h-8 rounded-full object-cover"
                        />
                      ) : (
                        <span className="text-primary-500 font-medium text-sm">
                          {user?.first_name?.[0] || user?.username?.[0] || 'U'}
                        </span>
                      )}
                    </div>
                    <span className="text-secondary-700 font-medium">
                      {user?.first_name || user?.username}
                    </span>
                  </Link>
                  
                  <button 
                    onClick={handleLogout}
                    className="text-secondary-500 hover:text-red-500 transition-colors"
                    title="退出登录"
                  >
                    <FaSignOutAlt className="text-lg" />
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-3">
                <Link to="/login" className="flex items-center gap-2 text-secondary-600 hover:text-primary-600 transition-colors">
                  <FaSignInAlt className="text-sm" />
                  <span>登录</span>
                </Link>
                <Link to="/register" className="btn-primary py-1.5">
                  注册
                </Link>
              </div>
            )}
          </div>

          <button 
            className="md:hidden text-secondary-600"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            {isMenuOpen ? <FaTimes className="text-xl" /> : <FaBars className="text-xl" />}
          </button>
        </div>
      </div>

      {isMenuOpen && (
        <div className="md:hidden bg-white border-t border-secondary-200 px-4 py-4">
          <div className="space-y-3">
            <Link 
              to="/" 
              className="flex items-center gap-3 text-secondary-700 hover:text-primary-600 py-2"
              onClick={() => setIsMenuOpen(false)}
            >
              <FaHome />
              <span>首页</span>
            </Link>
            
            <Link 
              to="/skills" 
              className="flex items-center gap-3 text-secondary-700 hover:text-primary-600 py-2"
              onClick={() => setIsMenuOpen(false)}
            >
              <FaSearch />
              <span>技能</span>
            </Link>
            
            <Link 
              to="/requests" 
              className="flex items-center gap-3 text-secondary-700 hover:text-primary-600 py-2"
              onClick={() => setIsMenuOpen(false)}
            >
              <FaSearch />
              <span>需求</span>
            </Link>
            
            {isAuthenticated && (
              <>
                <Link 
                  to="/matching" 
                  className="flex items-center gap-3 text-secondary-700 hover:text-primary-600 py-2"
                  onClick={() => setIsMenuOpen(false)}
                >
                  <FaSearch />
                  <span>智能匹配</span>
                </Link>
                
                <Link 
                  to="/requests/create" 
                  className="flex items-center gap-3 text-secondary-700 hover:text-primary-600 py-2"
                  onClick={() => setIsMenuOpen(false)}
                >
                  <FaPlus />
                  <span>发布需求</span>
                </Link>
                
                <hr className="my-2" />
                
                <Link 
                  to="/profile" 
                  className="flex items-center gap-3 text-secondary-700 hover:text-primary-600 py-2"
                  onClick={() => setIsMenuOpen(false)}
                >
                  <FaUser />
                  <span>个人中心</span>
                </Link>
                
                <Link 
                  to="/my-credits" 
                  className="flex items-center gap-3 text-secondary-700 hover:text-primary-600 py-2"
                  onClick={() => setIsMenuOpen(false)}
                >
                  <FaCoins />
                  <span>我的积分</span>
                </Link>
                
                <button 
                  onClick={handleLogout}
                  className="flex items-center gap-3 text-red-600 py-2 w-full text-left"
                >
                  <FaSignOutAlt />
                  <span>退出登录</span>
                </button>
              </>
            )}
            
            {!isAuthenticated && (
              <>
                <hr className="my-2" />
                <Link 
                  to="/login" 
                  className="flex items-center gap-3 text-secondary-700 hover:text-primary-600 py-2"
                  onClick={() => setIsMenuOpen(false)}
                >
                  <FaSignInAlt />
                  <span>登录</span>
                </Link>
                <Link 
                  to="/register" 
                  className="btn-primary w-full text-center"
                  onClick={() => setIsMenuOpen(false)}
                >
                  注册
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}

export default Navbar;

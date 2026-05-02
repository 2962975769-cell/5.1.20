import { Link } from 'react-router-dom';
import { FaHome, FaSearch } from 'react-icons/fa';

function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-secondary-50 px-4">
      <div className="max-w-md w-full text-center">
        <div className="mb-8">
          <h1 className="text-9xl font-bold text-primary-100">404</h1>
          <div className="relative -mt-16">
            <h2 className="text-3xl font-bold text-secondary-900 mb-4">
              页面未找到
            </h2>
            <p className="text-secondary-600 mb-8">
              抱歉，您访问的页面不存在或已被移除。
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <Link 
            to="/" 
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            <FaHome className="text-sm" />
            <span>返回首页</span>
          </Link>
          
          <Link 
            to="/skills" 
            className="btn-outline w-full flex items-center justify-center gap-2"
          >
            <FaSearch className="text-sm" />
            <span>浏览技能</span>
          </Link>
        </div>

        <div className="mt-12 p-6 bg-white rounded-xl border border-secondary-200">
          <h3 className="font-semibold text-secondary-900 mb-3">您可能想访问：</h3>
          <ul className="space-y-2 text-left">
            <li>
              <Link to="/" className="text-primary-600 hover:text-primary-700 hover:underline">
                首页
              </Link>
            </li>
            <li>
              <Link to="/skills" className="text-primary-600 hover:text-primary-700 hover:underline">
                浏览技能
              </Link>
            </li>
            <li>
              <Link to="/requests" className="text-primary-600 hover:text-primary-700 hover:underline">
                浏览需求
              </Link>
            </li>
            <li>
              <Link to="/matching" className="text-primary-600 hover:text-primary-700 hover:underline">
                智能匹配
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default NotFound;

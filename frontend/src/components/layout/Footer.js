import { Link } from 'react-router-dom';
import { FaFacebook, FaTwitter, FaInstagram, FaGithub, FaExchangeAlt } from 'react-icons/fa';

function Footer() {
  return (
    <footer className="bg-secondary-800 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="col-span-1 md:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-10 h-10 gradient-bg rounded-lg flex items-center justify-center">
                <FaExchangeAlt className="text-white text-lg" />
              </div>
              <span className="text-xl font-bold">技能交换平台</span>
            </div>
            <p className="text-secondary-300 mb-4 max-w-md">
              基于P2P协作与地域化服务理念的社区共享技能交换平台。
              用户可以发布技能需求或提供专长服务，通过地理位置+技能标签智能匹配，
              支持实时议价与预约。
            </p>
            <div className="flex gap-4">
              <a href="#" className="text-secondary-400 hover:text-white transition-colors">
                <FaFacebook className="text-xl" />
              </a>
              <a href="#" className="text-secondary-400 hover:text-white transition-colors">
                <FaTwitter className="text-xl" />
              </a>
              <a href="#" className="text-secondary-400 hover:text-white transition-colors">
                <FaInstagram className="text-xl" />
              </a>
              <a href="#" className="text-secondary-400 hover:text-white transition-colors">
                <FaGithub className="text-xl" />
              </a>
            </div>
          </div>

          <div>
            <h3 className="text-lg font-semibold mb-4">快速链接</h3>
            <ul className="space-y-2">
              <li>
                <Link to="/skills" className="text-secondary-300 hover:text-white transition-colors">
                  浏览技能
                </Link>
              </li>
              <li>
                <Link to="/requests" className="text-secondary-300 hover:text-white transition-colors">
                  浏览需求
                </Link>
              </li>
              <li>
                <Link to="/matching" className="text-secondary-300 hover:text-white transition-colors">
                  智能匹配
                </Link>
              </li>
              <li>
                <Link to="/requests/create" className="text-secondary-300 hover:text-white transition-colors">
                  发布需求
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-lg font-semibold mb-4">支持</h3>
            <ul className="space-y-2">
              <li>
                <a href="#" className="text-secondary-300 hover:text-white transition-colors">
                  帮助中心
                </a>
              </li>
              <li>
                <a href="#" className="text-secondary-300 hover:text-white transition-colors">
                  联系我们
                </a>
              </li>
              <li>
                <a href="#" className="text-secondary-300 hover:text-white transition-colors">
                  隐私政策
                </a>
              </li>
              <li>
                <a href="#" className="text-secondary-300 hover:text-white transition-colors">
                  服务条款
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-secondary-700 mt-12 pt-8 text-center text-secondary-400">
          <p>&copy; {new Date().getFullYear()} 技能交换平台. 保留所有权利.</p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;

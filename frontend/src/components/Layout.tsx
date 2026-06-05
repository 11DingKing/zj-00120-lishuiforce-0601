import { Layout as AntLayout, Menu, Avatar, Dropdown, Typography, Badge } from 'antd';
import {
  DashboardOutlined,
  FileTextOutlined,
  BuildOutlined,
  SettingOutlined,
  LogoutOutlined,
  UserOutlined,
  TeamOutlined,
  UnorderedListOutlined,
  WarningOutlined
} from '@ant-design/icons';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { authAPI } from '../services/api';

const { Header, Sider, Content } = AntLayout;
const { Text } = Typography;

const enterpriseMenuItems = [
  {
    key: '/dashboard',
    icon: <DashboardOutlined />,
    label: '首页看板',
  },
  {
    key: '/services',
    icon: <FileTextOutlined />,
    label: '办事大厅',
  },
  {
    key: '/enterprise/profile',
    icon: <BuildOutlined />,
    label: '企业档案',
  },
  {
    key: '/applications/new',
    icon: <FileTextOutlined />,
    label: '发起申请',
  },
  {
    key: '/applications',
    icon: <UnorderedListOutlined />,
    label: '我的申请',
  },
];

const operatorMenuItems = [
  {
    key: '/dashboard',
    icon: <DashboardOutlined />,
    label: '运营看板',
  },
  {
    key: '/services',
    icon: <FileTextOutlined />,
    label: '办事大厅',
  },
  {
    key: '/applications',
    icon: <FileTextOutlined />,
    label: '申请管理',
  },
  {
    key: '/admin/enterprises',
    icon: <TeamOutlined />,
    label: '企业管理',
  },
];

const adminMenuItems = [
  {
    key: '/dashboard',
    icon: <DashboardOutlined />,
    label: '运营看板',
  },
  {
    key: '/services',
    icon: <FileTextOutlined />,
    label: '办事大厅',
  },
  {
    key: '/applications',
    icon: <FileTextOutlined />,
    label: '申请管理',
  },
  {
    key: '/admin/service-items',
    icon: <UnorderedListOutlined />,
    label: '服务事项',
  },
  {
    key: '/admin/enterprises',
    icon: <TeamOutlined />,
    label: '企业管理',
  },
];

export default function MainLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const role = user?.role || 'enterprise';
  
  let menuItems = enterpriseMenuItems;
  if (role === 'operator') menuItems = operatorMenuItems;
  if (role === 'admin') menuItems = adminMenuItems;

  const handleLogout = async () => {
    try {
      await authAPI.logout();
    } catch (e) {}
    logout();
    navigate('/login');
  };

  const userMenuItems = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: user?.name,
    },
    {
      key: 'role',
      icon: <SettingOutlined />,
      label: role === 'enterprise' ? '企业用户' : role === 'operator' ? '运营人员' : '管理员',
      disabled: true,
    },
    {
      type: 'divider' as const,
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      onClick: handleLogout,
    },
  ];

  const selectedKey = menuItems.some(item => item.key === location.pathname) 
    ? location.pathname 
    : menuItems[0].key;

  return (
    <AntLayout style={{ minHeight: '100vh' }}>
      <Sider theme="dark" width={220} style={{ position: 'fixed', left: 0, top: 0, bottom: 0, zIndex: 10 }}>
        <div className="h-16 flex items-center justify-center border-b border-gray-700">
          <span className="text-white text-lg font-bold">🏛️ 经心办</span>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{ height: 'calc(100% - 64px)', borderRight: 0 }}
        />
      </Sider>

      <AntLayout style={{ marginLeft: 220 }}>
        <Header 
          className="bg-white shadow-sm flex items-center justify-between px-6"
          style={{ position: 'sticky', top: 0, zIndex: 9, height: 64 }}
        >
          <div>
            <span className="text-lg font-medium">
              丽水经济技术开发区 · 经心办政企服务平台
            </span>
            <span className="ml-3 text-xs text-gray-500">
              {role === 'enterprise' ? '企业服务端' : role === 'operator' ? '运营管理端' : '系统管理端'}
            </span>
          </div>

          <div className="flex items-center gap-4">
            {role !== 'enterprise' && (
              <Badge count={3} size="small" offset={[0, 2]}>
                <WarningOutlined 
                  className="text-orange-500 text-lg cursor-pointer"
                  onClick={() => navigate('/applications')}
                />
              </Badge>
            )}

            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
              <div className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 px-3 py-1.5 rounded transition-colors">
                <Avatar size="small" icon={<UserOutlined />} />
                <Text>{user?.name}</Text>
              </div>
            </Dropdown>
          </div>
        </Header>

        <Content className="p-6 bg-gray-50 min-h-[calc(100vh-64px)]">
          {children}
        </Content>
      </AntLayout>
    </AntLayout>
  );
}

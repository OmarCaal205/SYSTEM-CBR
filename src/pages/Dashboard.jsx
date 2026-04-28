import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
// Agregamos el ícono "Wallet" (Billetera) para el Cierre de Caja
import { Users, DollarSign, CreditCard, LayoutDashboard, LogOut, Wallet } from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../config/firebase';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import Clientes from './Clientes';
import Prestamos from './Prestamos';
import Pagos from './Pagos';
import CierreCaja from './CierreCaja';

const Dashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('dashboard');

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/');
    } catch (error) {
      console.error('Error al cerrar sesión:', error);
    }
  };

  // AQUÍ ESTÁ LA MAGIA: Quitamos las validaciones. Todos ven todo.
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'clientes', label: 'Clientes', icon: Users },
    { id: 'prestamos', label: 'Préstamos', icon: DollarSign },
    { id: 'pagos', label: 'Pagos', icon: CreditCard },
    // NUEVO: Agregamos el Cierre de Caja al menú
    { id: 'cierre', label: 'Cierre de Caja', icon: Wallet },
  ];

  // Listener para botones de acceso rápido
  useEffect(() => {
    const handleCambiarTab = (e) => {
      setActiveTab(e.detail);
    };
    window.addEventListener('cambiarTab', handleCambiarTab);
    return () => window.removeEventListener('cambiarTab', handleCambiarTab);
  }, []);

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Navbar */}
      <nav className="bg-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-blue-600">Sistema de Cobros</h1>
          <div className="flex items-center gap-4">
            <span className="text-gray-600">{user?.email}</span>
            <button
              onClick={handleLogout}
              className="bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600 flex items-center gap-2"
            >
              <LogOut size={18} />
              Cerrar Sesión
            </button>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto p-6">
        {/* Menú de pestañas */}
        <div className="bg-white rounded-lg shadow-md mb-6">
          <div className="flex border-b overflow-x-auto">
            {menuItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2 px-6 py-4 font-medium transition-colors whitespace-nowrap ${
                    activeTab === item.id
                      ? 'text-blue-600 border-b-2 border-blue-600'
                      : 'text-gray-600 hover:text-blue-600'
                  }`}
                >
                  <Icon size={20} />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Contenido según la pestaña activa */}
        <div className="bg-white rounded-lg shadow-md p-6">
          {activeTab === 'dashboard' && <DashboardHome />}
          {activeTab === 'clientes' && <Clientes />}
          {activeTab === 'prestamos' && <Prestamos />}
          {activeTab === 'pagos' && <Pagos />}
          {/* NUEVO: Condición para mostrar el Cierre de Caja */}
          {activeTab === 'cierre' && <CierreCaja />}
        </div>
      </div>
    </div>
  );
};

// Componente para el Dashboard principal con estadísticas dinámicas
const DashboardHome = () => {
  const [stats, setStats] = useState({
    totalClientes: 0,
    prestamosActivos: 0,
    totalPorCobrar: 0,
    totalPrestado: 0,
    totalCobrado: 0
  });
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    cargarEstadisticas();
  }, [user]);

  const cargarEstadisticas = async () => {
    try {
      const clientesSnapshot = await getDocs(collection(db, 'clientes'));
      const totalClientes = clientesSnapshot.size;

      const prestamosSnapshot = await getDocs(collection(db, 'prestamos'));
      const prestamosData = prestamosSnapshot.docs.map(doc => doc.data());

      const prestamosActivos = prestamosData.filter(p => p.saldoPendiente > 0).length;
      const totalPorCobrar = prestamosData.reduce((sum, p) => sum + (p.saldoPendiente || 0), 0);
      const totalPrestado = prestamosData.reduce((sum, p) => sum + (p.montoInicial || 0), 0);

      const pagosSnapshot = await getDocs(collection(db, 'pagos'));
      const pagosData = pagosSnapshot.docs.map(doc => doc.data());
      const totalCobrado = pagosData.reduce((sum, p) => sum + (p.monto || 0), 0);

      setStats({
        totalClientes,
        prestamosActivos,
        totalPorCobrar,
        totalPrestado,
        totalCobrado
      });
      setLoading(false);
    } catch (error) {
      console.error('Error al cargar estadísticas:', error);
      setLoading(false);
    }
  };

  const formatearMoneda = (cantidad) => {
    return `Q${parseFloat(cantidad).toFixed(2)}`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-xl text-gray-600">Cargando estadísticas...</p>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-3xl font-bold text-gray-800 mb-6">
        Bienvenido al Sistema de Cobros
      </h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-blue-50 p-6 rounded-lg border border-blue-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-blue-600 text-sm font-medium">Total Clientes</p>
              <p className="text-3xl font-bold text-blue-700 mt-2">{stats.totalClientes}</p>
            </div>
            <Users className="text-blue-600" size={40} />
          </div>
        </div>

        <div className="bg-green-50 p-6 rounded-lg border border-green-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-green-600 text-sm font-medium">Préstamos Activos</p>
              <p className="text-3xl font-bold text-green-700 mt-2">{stats.prestamosActivos}</p>
            </div>
            <DollarSign className="text-green-600" size={40} />
          </div>
        </div>

        <div className="bg-purple-50 p-6 rounded-lg border border-purple-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-purple-600 text-sm font-medium">Total por Cobrar</p>
              <p className="text-3xl font-bold text-purple-700 mt-2">{formatearMoneda(stats.totalPorCobrar)}</p>
            </div>
            <CreditCard className="text-purple-600" size={40} />
          </div>
        </div>

        <div className="bg-orange-50 p-6 rounded-lg border border-orange-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-orange-600 text-sm font-medium">Total Prestado</p>
              <p className="text-3xl font-bold text-orange-700 mt-2">{formatearMoneda(stats.totalPrestado)}</p>
            </div>
            <DollarSign className="text-orange-600" size={40} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="text-lg font-bold text-gray-800 mb-4">Resumen Financiero</h3>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-gray-600">Total prestado:</span>
              <span className="font-semibold">{formatearMoneda(stats.totalPrestado)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Total cobrado:</span>
              <span className="font-semibold text-green-600">{formatearMoneda(stats.totalCobrado)}</span>
            </div>
            <div className="flex justify-between border-t pt-2">
              <span className="text-gray-600">Por cobrar:</span>
              <span className="font-bold text-lg text-red-600">{formatearMoneda(stats.totalPorCobrar)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Ganancia generada:</span>
              <span className="font-bold text-lg text-blue-600">
                {formatearMoneda(stats.totalCobrado - (stats.totalPrestado - stats.totalPorCobrar))}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="text-lg font-bold text-gray-800 mb-4">Accesos Rápidos</h3>
          <div className="space-y-2">
            
            <button
              onClick={() => {
                const event = new CustomEvent('cambiarTab', { detail: 'clientes' });
                window.dispatchEvent(event);
              }}
              className="w-full text-left px-4 py-3 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
            >
              <p className="font-medium text-blue-700">Gestionar Clientes</p>
              <p className="text-sm text-blue-600">Agregar o editar clientes</p>
            </button>
            <button
              onClick={() => {
                const event = new CustomEvent('cambiarTab', { detail: 'prestamos' });
                window.dispatchEvent(event);
              }}
              className="w-full text-left px-4 py-3 bg-green-50 hover:bg-green-100 rounded-lg transition-colors"
            >
              <p className="font-medium text-green-700">Nuevo Préstamo</p>
              <p className="text-sm text-green-600">Crear un préstamo nuevo</p>
            </button>

            <button
              onClick={() => {
                const event = new CustomEvent('cambiarTab', { detail: 'pagos' });
                window.dispatchEvent(event);
              }}
              className="w-full text-left px-4 py-3 bg-purple-50 hover:bg-purple-100 rounded-lg transition-colors"
            >
              <p className="font-medium text-purple-700">Registrar Pago</p>
              <p className="text-sm text-purple-600">Registrar un pago recibido</p>
            </button>

            {/* NUEVO: Botón de acceso rápido al Cierre */}
            <button
              onClick={() => {
                const event = new CustomEvent('cambiarTab', { detail: 'cierre' });
                window.dispatchEvent(event);
              }}
              className="w-full text-left px-4 py-3 bg-yellow-50 hover:bg-yellow-100 rounded-lg transition-colors"
            >
              <p className="font-medium text-yellow-700">Cierre de Caja</p>
              <p className="text-sm text-yellow-600">Ver recaudación del día</p>
            </button>

          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="text-lg font-bold text-gray-800 mb-4">Estado de Préstamos</h3>
          <GraficaEstadoPrestamos userId={user?.uid} />
        </div>

        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="text-lg font-bold text-gray-800 mb-4">Resumen de Ingresos</h3>
          <GraficaIngresos stats={stats} />
        </div>
      </div>
    </div>
  );
};

// Componente de gráfica de estado de préstamos
const GraficaEstadoPrestamos = ({ userId }) => {
  const [dataPrestamos, setDataPrestamos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    cargarDatosPrestamos();
  }, [userId]);

  const cargarDatosPrestamos = async () => {
    try {
      const prestamosSnapshot = await getDocs(collection(db, 'prestamos'));
      const prestamosData = prestamosSnapshot.docs.map(doc => doc.data());

      const activos = prestamosData.filter(p => p.saldoPendiente > 0 && new Date(p.fechaVencimiento) > new Date()).length;
      const vencidos = prestamosData.filter(p => p.saldoPendiente > 0 && new Date(p.fechaVencimiento) <= new Date()).length;
      const pagados = prestamosData.filter(p => p.saldoPendiente <= 0).length;

      setDataPrestamos([
        { name: 'Activos', value: activos, color: '#10b981' },
        { name: 'Vencidos', value: vencidos, color: '#ef4444' },
        { name: 'Pagados', value: pagados, color: '#3b82f6' }
      ]);
      setLoading(false);
    } catch (error) {
      console.error('Error al cargar datos de préstamos:', error);
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="text-center py-8 text-gray-500">Cargando gráfica...</div>;
  }

  const total = dataPrestamos.reduce((sum, item) => sum + item.value, 0);

  if (total === 0) {
    return <div className="text-center py-8 text-gray-500">No hay datos para mostrar</div>;
  }

  return (
    <div>
      <ResponsiveContainer width="100%" height={250}>
        <PieChart>
          <Pie
            data={dataPrestamos}
            cx="50%"
            cy="50%"
            labelLine={false}
            label={({ name, value }) => `${name}: ${value}`}
            outerRadius={80}
            fill="#8884d8"
            dataKey="value"
          >
            {dataPrestamos.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip />
        </PieChart>
      </ResponsiveContainer>
      <div className="mt-4 space-y-2">
        {dataPrestamos.map((item) => (
          <div key={item.name} className="flex justify-between items-center">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }}></div>
              <span className="text-sm text-gray-700">{item.name}</span>
            </div>
            <span className="text-sm font-semibold">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// Componente de gráfica de ingresos
const GraficaIngresos = ({ stats }) => {
  const data = [
    {
      name: 'Prestado',
      monto: stats.totalPrestado,
      fill: '#f59e0b'
    },
    {
      name: 'Cobrado',
      monto: stats.totalCobrado,
      fill: '#10b981'
    },
    {
      name: 'Por Cobrar',
      monto: stats.totalPorCobrar,
      fill: '#ef4444'
    }
  ];

  const formatearMoneda = (value) => {
    return `Q${parseFloat(value).toFixed(0)}`;
  };

  return (
    <ResponsiveContainer width="100%" height={250}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="name" />
        <YAxis tickFormatter={formatearMoneda} />
        <Tooltip formatter={(value) => formatearMoneda(value)} />
        <Bar dataKey="monto" radius={[8, 8, 0, 0]}>
          {data.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={entry.fill} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
};

export default Dashboard;
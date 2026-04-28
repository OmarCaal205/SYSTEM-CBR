import { useState, useEffect } from 'react';
import { collection, addDoc, getDocs, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import { DollarSign, Plus, Calendar, AlertCircle, CheckCircle, XCircle, X } from 'lucide-react';

const Prestamos = () => {
  const [prestamos, setPrestamos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [filtro, setFiltro] = useState('todos'); // todos, activos, pagados, vencidos
  const { user } = useAuth();

  const [formData, setFormData] = useState({
    clienteId: '',
    montoInicial: '',
    tasaInteres: '',
    plazo: '',
    tipoPlazo: 'dias', // dias o meses
    tipoInteres: 'mensual', // diario o mensual
    fechaInicio: new Date().toISOString().split('T')[0]
  });

  useEffect(() => {
    cargarDatos();
  }, [user]);

  const cargarDatos = async () => {
    try {
      // Cargar clientes (Sin el filtro where)
      const clientesSnapshot = await getDocs(collection(db, 'clientes'));
      const clientesData = clientesSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setClientes(clientesData);

      // Cargar préstamos (Sin el filtro where)
      const prestamosSnapshot = await getDocs(collection(db, 'prestamos'));
      const prestamosData = prestamosSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setPrestamos(prestamosData);
      setLoading(false);
    } catch (error) {
      console.error('Error al cargar datos:', error);
      setLoading(false);
    }
  };

  const calcularFechaVencimiento = (fechaInicio, plazo, tipoPlazo) => {
    const fecha = new Date(fechaInicio);
    if (tipoPlazo === 'dias') {
      fecha.setDate(fecha.getDate() + parseInt(plazo));
    } else {
      fecha.setMonth(fecha.getMonth() + parseInt(plazo));
    }
    return fecha;
  };

  const calcularInteresTotal = (monto, tasa, plazo, tipoInteres) => {
    const montoNum = parseFloat(monto);
    const tasaNum = parseFloat(tasa) / 100;
    
    if (tipoInteres === 'mensual') {
      return montoNum * tasaNum * plazo;
    } else {
      return montoNum * tasaNum * plazo;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      const montoInicial = parseFloat(formData.montoInicial);
      const interesTotal = calcularInteresTotal(
        formData.montoInicial,
        formData.tasaInteres,
        formData.plazo,
        formData.tipoInteres
      );
      const montoTotal = montoInicial + interesTotal;
      const fechaVencimiento = calcularFechaVencimiento(
        formData.fechaInicio,
        formData.plazo,
        formData.tipoPlazo
      );

      const cliente = clientes.find(c => c.id === formData.clienteId);

      await addDoc(collection(db, 'prestamos'), {
        ...formData,
        clienteNombre: cliente.nombre,
        userId: user.uid, // Guardamos quién lo creó, pero ya no limita la vista
        montoInicial,
        tasaInteres: parseFloat(formData.tasaInteres),
        plazo: parseInt(formData.plazo),
        interesTotal,
        montoTotal,
        saldoPendiente: montoTotal,
        fechaVencimiento: fechaVencimiento.toISOString(),
        estado: 'activo',
        createdAt: new Date()
      });

      setShowModal(false);
      setFormData({
        clienteId: '',
        montoInicial: '',
        tasaInteres: '',
        plazo: '',
        tipoPlazo: 'dias',
        tipoInteres: 'mensual',
        fechaInicio: new Date().toISOString().split('T')[0]
      });
      cargarDatos();
    } catch (error) {
      console.error('Error al crear préstamo:', error);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('¿Estás seguro de eliminar este préstamo?')) {
      try {
        await deleteDoc(doc(db, 'prestamos', id));
        cargarDatos();
      } catch (error) {
        console.error('Error al eliminar préstamo:', error);
      }
    }
  };

  const getEstadoColor = (estado) => {
    switch (estado) {
      case 'activo':
        return 'bg-blue-100 text-blue-800';
      case 'pagado':
        return 'bg-green-100 text-green-800';
      case 'vencido':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const verificarVencimiento = (prestamo) => {
    const hoy = new Date();
    const vencimiento = new Date(prestamo.fechaVencimiento);
    
    if (prestamo.saldoPendiente <= 0) return 'pagado';
    if (hoy > vencimiento) return 'vencido';
    return 'activo';
  };

  const prestamosFiltrados = prestamos.filter(prestamo => {
    const estadoReal = verificarVencimiento(prestamo);
    if (filtro === 'todos') return true;
    return estadoReal === filtro;
  });

  const formatearMoneda = (cantidad) => {
    return `Q${parseFloat(cantidad).toFixed(2)}`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-xl text-gray-600">Cargando préstamos...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h2 className="text-3xl font-bold text-gray-800">Préstamos</h2>
        <button
          onClick={() => setShowModal(true)}
          className="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 flex items-center gap-2"
          disabled={clientes.length === 0}
        >
          <Plus size={20} />
          Nuevo Préstamo
        </button>
      </div>

      {clientes.length === 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <p className="text-yellow-800">
            Primero debes agregar clientes antes de crear préstamos.
          </p>
        </div>
      )}

      {/* Filtros */}
      <div className="flex gap-3">
        {[
          { id: 'todos', label: 'Todos' },
          { id: 'activo', label: 'Activos' },
          { id: 'vencido', label: 'Vencidos' },
          { id: 'pagado', label: 'Pagados' }
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFiltro(f.id)}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              filtro === f.id
                ? 'bg-blue-500 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-100'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Lista de préstamos */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {prestamosFiltrados.length === 0 ? (
          <div className="col-span-full text-center py-12 text-gray-500">
            No hay préstamos en esta categoría
          </div>
        ) : (
          prestamosFiltrados.map((prestamo) => {
            const estadoReal = verificarVencimiento(prestamo);
            const porcentajePagado = ((prestamo.montoTotal - prestamo.saldoPendiente) / prestamo.montoTotal) * 100;

            return (
              <div key={prestamo.id} className="bg-white rounded-lg shadow-md p-6 border-l-4 border-blue-500">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-lg font-bold text-gray-800">{prestamo.clienteNombre}</h3>
                    <span className={`inline-block px-2 py-1 rounded-full text-xs font-semibold mt-1 ${getEstadoColor(estadoReal)}`}>
                      {estadoReal.toUpperCase()}
                    </span>
                  </div>
                  <button
                    onClick={() => handleDelete(prestamo.id)}
                    className="text-red-500 hover:text-red-700"
                  >
                    <XCircle size={20} />
                  </button>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Monto prestado:</span>
                    <span className="font-semibold">{formatearMoneda(prestamo.montoInicial)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Interés ({prestamo.tasaInteres}%):</span>
                    <span className="font-semibold">{formatearMoneda(prestamo.interesTotal)}</span>
                  </div>
                  <div className="flex justify-between border-t pt-2">
                    <span className="text-gray-600">Total a pagar:</span>
                    <span className="font-bold text-lg">{formatearMoneda(prestamo.montoTotal)}</span>
                  </div>
                  <div className="flex justify-between text-red-600">
                    <span>Saldo pendiente:</span>
                    <span className="font-bold">{formatearMoneda(prestamo.saldoPendiente)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-gray-500 mt-3">
                    <span>Plazo: {prestamo.plazo} {prestamo.tipoPlazo}</span>
                    <span>Vence: {new Date(prestamo.fechaVencimiento).toLocaleDateString()}</span>
                  </div>
                </div>

                {/* Barra de progreso */}
                <div className="mt-4">
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-green-500 h-2 rounded-full transition-all"
                      style={{ width: `${porcentajePagado}%` }}
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1 text-right">{porcentajePagado.toFixed(0)}% pagado</p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold">Nuevo Préstamo</h3>
              <button onClick={() => setShowModal(false)} className="text-gray-500 hover:text-gray-700">
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Cliente</label>
                <select
                  value={formData.clienteId}
                  onChange={(e) => setFormData({ ...formData, clienteId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                  required
                >
                  <option value="">Selecciona un cliente</option>
                  {clientes.map((cliente) => (
                    <option key={cliente.id} value={cliente.id}>
                      {cliente.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Monto a prestar (Q)</label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.montoInicial}
                  onChange={(e) => setFormData({ ...formData, montoInicial: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tasa de interés (%)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.tasaInteres}
                    onChange={(e) => setFormData({ ...formData, tasaInteres: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tipo</label>
                  <select
                    value={formData.tipoInteres}
                    onChange={(e) => setFormData({ ...formData, tipoInteres: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                  >
                    <option value="mensual">Mensual</option>
                    <option value="diario">Diario</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Plazo</label>
                  <input
                    type="number"
                    value={formData.plazo}
                    onChange={(e) => setFormData({ ...formData, plazo: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">En</label>
                  <select
                    value={formData.tipoPlazo}
                    onChange={(e) => setFormData({ ...formData, tipoPlazo: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                  >
                    <option value="dias">Días</option>
                    <option value="meses">Meses</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Fecha de inicio</label>
                <input
                  type="date"
                  value={formData.fechaInicio}
                  onChange={(e) => setFormData({ ...formData, fechaInicio: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                  required
                />
              </div>

              {/* Vista previa del cálculo */}
              {formData.montoInicial && formData.tasaInteres && formData.plazo && (
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                  <p className="text-sm font-medium text-blue-900 mb-2">Vista previa:</p>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span>Monto prestado:</span>
                      <span className="font-semibold">{formatearMoneda(formData.montoInicial)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Interés total:</span>
                      <span className="font-semibold">
                        {formatearMoneda(calcularInteresTotal(
                          formData.montoInicial,
                          formData.tasaInteres,
                          formData.plazo,
                          formData.tipoInteres
                        ))}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-blue-200 pt-1">
                      <span className="font-bold">Total a pagar:</span>
                      <span className="font-bold">
                        {formatearMoneda(
                          parseFloat(formData.montoInicial) +
                          calcularInteresTotal(
                            formData.montoInicial,
                            formData.tasaInteres,
                            formData.plazo,
                            formData.tipoInteres
                          )
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  className="flex-1 bg-blue-500 text-white py-2 rounded-lg hover:bg-blue-600"
                >
                  Crear Préstamo
                </button>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400"
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Prestamos;
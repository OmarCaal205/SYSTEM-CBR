import { useState, useEffect } from 'react';
import { collection, addDoc, getDocs, query, updateDoc, doc, orderBy } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import { DollarSign, Calendar, Receipt, Search } from 'lucide-react';

const Pagos = () => {
  const [prestamos, setPrestamos] = useState([]);
  const [pagos, setPagos] = useState([]);
  const [prestamoSeleccionado, setPrestamoSeleccionado] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filtroCliente, setFiltroCliente] = useState('');
  const { user } = useAuth();

  const [formPago, setFormPago] = useState({
    monto: '',
    fecha: new Date().toISOString().split('T')[0],
    notas: ''
  });

  useEffect(() => {
    cargarDatos();
  }, [user]);

  const cargarDatos = async () => {
    try {
      // Cargar préstamos (Sin filtro de usuario)
      const prestamosSnapshot = await getDocs(collection(db, 'prestamos'));
      const prestamosData = prestamosSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setPrestamos(prestamosData);

      // Cargar todos los pagos ordenados por fecha (Sin filtro de usuario)
      const qPagos = query(
        collection(db, 'pagos'),
        orderBy('fecha', 'desc')
      );
      const pagosSnapshot = await getDocs(qPagos);
      const pagosData = pagosSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setPagos(pagosData);

      setLoading(false);
    } catch (error) {
      console.error('Error al cargar datos:', error);
      setLoading(false);
    }
  };

  const handleRegistrarPago = async (e) => {
    e.preventDefault();

    if (!prestamoSeleccionado) {
      alert('Selecciona un préstamo');
      return;
    }

    const montoPago = parseFloat(formPago.monto);

    if (montoPago <= 0) {
      alert('El monto debe ser mayor a 0');
      return;
    }

    if (montoPago > prestamoSeleccionado.saldoPendiente) {
      alert('El monto no puede ser mayor al saldo pendiente');
      return;
    }

    try {
      // Registrar el pago
      await addDoc(collection(db, 'pagos'), {
        prestamoId: prestamoSeleccionado.id,
        clienteNombre: prestamoSeleccionado.clienteNombre,
        userId: user.uid, // Guardamos quién registró el pago por auditoría
        monto: montoPago,
        fecha: formPago.fecha,
        notas: formPago.notas,
        createdAt: new Date()
      });

      // Actualizar saldo del préstamo
      const nuevoSaldo = prestamoSeleccionado.saldoPendiente - montoPago;
      const prestamoRef = doc(db, 'prestamos', prestamoSeleccionado.id);
      await updateDoc(prestamoRef, {
        saldoPendiente: nuevoSaldo,
        estado: nuevoSaldo <= 0 ? 'pagado' : 'activo'
      });

      // Limpiar formulario
      setFormPago({
        monto: '',
        fecha: new Date().toISOString().split('T')[0],
        notas: ''
      });
      setPrestamoSeleccionado(null);

      // Recargar datos
      cargarDatos();
      alert('Pago registrado exitosamente');
    } catch (error) {
      console.error('Error al registrar pago:', error);
      alert('Error al registrar el pago');
    }
  };

  const formatearMoneda = (cantidad) => {
    return `Q${parseFloat(cantidad).toFixed(2)}`;
  };

  const formatearFecha = (fecha) => {
    return new Date(fecha).toLocaleDateString('es-GT');
  };

  const prestamosConSaldo = prestamos.filter(p => p.saldoPendiente > 0);

  const prestamosFiltrados = filtroCliente
    ? prestamosConSaldo.filter(p =>
        p.clienteNombre.toLowerCase().includes(filtroCliente.toLowerCase())
      )
    : prestamosConSaldo;

  const pagosPorPrestamo = prestamoSeleccionado
    ? pagos.filter(p => p.prestamoId === prestamoSeleccionado.id)
    : [];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-xl text-gray-600">Cargando pagos...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-gray-800">Registro de Pagos</h2>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Panel izquierdo - Lista de préstamos */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="text-xl font-bold text-gray-800 mb-4">Préstamos con saldo pendiente</h3>

          {/* Buscador */}
          <div className="relative mb-4">
            <Search className="absolute left-3 top-3 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="Buscar cliente..."
              value={filtroCliente}
              onChange={(e) => setFiltroCliente(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
            />
          </div>

          {prestamosFiltrados.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              {filtroCliente
                ? 'No se encontraron préstamos'
                : 'No hay préstamos con saldo pendiente'}
            </div>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {prestamosFiltrados.map((prestamo) => (
                <div
                  key={prestamo.id}
                  onClick={() => setPrestamoSeleccionado(prestamo)}
                  className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                    prestamoSeleccionado?.id === prestamo.id
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-blue-300'
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-bold text-gray-800">{prestamo.clienteNombre}</h4>
                    <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full">
                      ACTIVO
                    </span>
                  </div>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between text-gray-600">
                      <span>Total del préstamo:</span>
                      <span className="font-semibold">{formatearMoneda(prestamo.montoTotal)}</span>
                    </div>
                    <div className="flex justify-between text-red-600">
                      <span>Saldo pendiente:</span>
                      <span className="font-bold">{formatearMoneda(prestamo.saldoPendiente)}</span>
                    </div>
                    <div className="text-xs text-gray-500 mt-2">
                      Vence: {formatearFecha(prestamo.fechaVencimiento)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Panel derecho - Formulario de pago */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="text-xl font-bold text-gray-800 mb-4">Registrar Pago</h3>

          {!prestamoSeleccionado ? (
            <div className="text-center py-12 text-gray-500">
              <Receipt size={48} className="mx-auto mb-3 text-gray-300" />
              <p>Selecciona un préstamo para registrar un pago</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Info del préstamo seleccionado */}
              <div className="bg-gray-50 p-4 rounded-lg">
                <h4 className="font-bold text-gray-800 mb-2">{prestamoSeleccionado.clienteNombre}</h4>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Saldo pendiente:</span>
                    <span className="font-bold text-red-600">
                      {formatearMoneda(prestamoSeleccionado.saldoPendiente)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Formulario */}
              <form onSubmit={handleRegistrarPago} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Monto del pago (Q)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formPago.monto}
                    onChange={(e) => setFormPago({ ...formPago, monto: e.target.value })}
                    max={prestamoSeleccionado.saldoPendiente}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                    placeholder="0.00"
                    required
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Máximo: {formatearMoneda(prestamoSeleccionado.saldoPendiente)}
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Fecha del pago
                  </label>
                  <input
                    type="date"
                    value={formPago.fecha}
                    onChange={(e) => setFormPago({ ...formPago, fecha: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Notas (opcional)
                  </label>
                  <textarea
                    value={formPago.notas}
                    onChange={(e) => setFormPago({ ...formPago, notas: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                    rows="3"
                    placeholder="Ej: Pago mensual, abono parcial..."
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-green-500 text-white py-3 rounded-lg hover:bg-green-600 font-semibold"
                >
                  Registrar Pago
                </button>
              </form>

              {/* Historial de pagos del préstamo */}
              {pagosPorPrestamo.length > 0 && (
                <div className="mt-6 border-t pt-4">
                  <h4 className="font-semibold text-gray-700 mb-3">Historial de pagos</h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {pagosPorPrestamo.map((pago) => (
                      <div key={pago.id} className="flex justify-between items-center text-sm bg-gray-50 p-3 rounded">
                        <div>
                          <p className="font-semibold text-gray-800">{formatearMoneda(pago.monto)}</p>
                          <p className="text-xs text-gray-500">{formatearFecha(pago.fecha)}</p>
                          {pago.notas && (
                            <p className="text-xs text-gray-600 mt-1">{pago.notas}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Tabla de últimos pagos */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h3 className="text-xl font-bold text-gray-800 mb-4">Últimos Pagos Registrados</h3>
        
        {pagos.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            No hay pagos registrados
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Fecha</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Cliente</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Monto</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Notas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {pagos.slice(0, 10).map((pago) => (
                  <tr key={pago.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {formatearFecha(pago.fecha)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap font-medium text-gray-900">
                      {pago.clienteNombre}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-green-600">
                      {formatearMoneda(pago.monto)}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {pago.notas || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default Pagos;
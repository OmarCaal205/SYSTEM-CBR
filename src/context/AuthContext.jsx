import { createContext, useContext, useEffect, useState } from 'react';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged 
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore'; // Importamos funciones de Firestore
import { auth, db } from '../config/firebase'; // Asegúrate de que esta ruta sea correcta

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        // 1. Si el usuario inició sesión, buscamos su documento en la colección "usuarios"
        const docRef = doc(db, "usuarios", currentUser.uid);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          // 2. Si el documento existe, unimos los datos de Auth con los de Firestore (como el rol)
          setUser({ ...currentUser, ...docSnap.data() });
        } else {
          // Si por alguna razón no tiene documento en la BD, lo dejamos con la info básica
          setUser(currentUser);
        }
      } else {
        // Si cerró sesión
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Actualizamos el signup para que al registrar, también guarde el rol en la base de datos
  const signup = async (email, password, rol = 'cobrador') => {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    
    // Creamos su perfil en Firestore con el rol asignado
    await setDoc(doc(db, "usuarios", userCredential.user.uid), {
      email: email,
      rol: rol,
      fechaCreacion: new Date()
    });

    return userCredential;
  };

  const login = (email, password) => {
    return signInWithEmailAndPassword(auth, email, password);
  };

  const logout = () => {
    return signOut(auth);
  };

  return (
    <AuthContext.Provider value={{ user, signup, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};
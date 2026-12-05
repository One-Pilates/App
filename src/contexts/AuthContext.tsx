import React, {
  createContext,
  useState,
  useEffect,
  useContext,
  ReactNode,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Alert } from "react-native";
import api from "../services/api";
export interface Endereco {
  rua?: string;
  numero?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
  uf?: string;
  cep?: string;
}
export interface Especialidade {
  id: number;
  nome: string;
}
export interface User {
  id: number;
  nome: string;
  email: string;
  role: string;
  cargo: string;
  cpf: string | null;
  telefone: string | null;
  dataNascimento: string | null;
  idade?: string | null;
  endereco: Endereco | null;
  especialidades: Especialidade[] | null;
  foto: string | null;
  observacoes: string | null;
  notificacaoAtiva: boolean;
  primeiroAcesso: boolean;
  status: boolean;
}

interface LoginResult {
  success: boolean;
  message?: string;
  primeiroAcesso?: boolean;
}

interface AuthContextData {
  signed: boolean;
  user: User | null;
  loading: boolean;
  setUser: (user: User | null) => void;
  updateUser: (user: User) => Promise<void>;
  login: (email: string, senha: string, remember?: boolean) => Promise<LoginResult>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextData>({} as AuthContextData);

export const STORAGE_KEY_REMEMBER_SESSION = "@onepilates_remember_session";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadStorageData() {
      try {
        const remember = await AsyncStorage.getItem(STORAGE_KEY_REMEMBER_SESSION);
        const storedToken = await AsyncStorage.getItem("token");
        const storedUser = await AsyncStorage.getItem("user");

        // Se o usuário marcou para lembrar e possui credenciais válidas salvas, restaura a sessão
        if (remember === "true" && storedToken && storedUser) {
          setUser(JSON.parse(storedUser) as User);
        } else if (remember !== "true") {
          // Se não optou por manter conectado, limpa a sessão ao reabrir o app
          await AsyncStorage.removeItem("token");
          await AsyncStorage.removeItem("user");
          setUser(null);
        }
      } catch (error) {
        console.error("Falha ao carregar dados do armazenamento", error);
      } finally {
        setLoading(false);
      }
    }

    loadStorageData();
  }, []);

  async function login(email: string, senha: string, remember: boolean = false): Promise<LoginResult> {
    try {
      const normalizedEmail = email.trim();
      const response = await api.post("/auth/login", { email: normalizedEmail, senha });
      const data = response.data;

      const tokenCandidate =
        data?.token ||
        data?.accessToken ||
        data?.jwt ||
        data?.bearerToken ||
        data?.funcionario?.token ||
        "";

      const tokenRaw = tokenCandidate.toString().trim();

      const token = tokenRaw.toLowerCase().startsWith("bearer ")
        ? tokenRaw.substring(7).trim()
        : tokenRaw;

      if (!token) {
        console.warn("Token não encontrado na resposta do login:", data);

        return {
          success: false,
          message: "Token não encontrado na resposta do login.",
        };
      }

      const rawUser = data?.funcionario;
      if (!rawUser) {
        return {
          success: false,
          message: "Dados do usuário não encontrados na resposta do login.",
        };
      }

      const userData: User = {
        ...rawUser,
        role: rawUser.role || data?.role || "",
      };

      // Salva ou atualiza a preferência de manter a sessão conectada
      await AsyncStorage.setItem(STORAGE_KEY_REMEMBER_SESSION, remember ? "true" : "false");
      await AsyncStorage.setItem("token", JSON.stringify(token));
      await AsyncStorage.setItem("user", JSON.stringify(userData));

      setUser(userData);

      return { success: true, primeiroAcesso: !!userData.primeiroAcesso };
    } catch (error: any) {
      const status = error?.response?.status;
      const responseData = error?.response?.data;
      const codigoErro = responseData?.codigoErro;
      const backendMessage =
        typeof responseData === "string"
          ? responseData
          : responseData?.erro || responseData?.message;

      console.warn("Falha no login:", {
        status,
        codigoErro,
        erro: backendMessage || error?.message,
      });

      let userMessage = "E-mail ou senha incorretos. Verifique suas credenciais.";

      if (!error?.response) {
        userMessage =
          "Não foi possível conectar ao servidor. Verifique sua conexão ou se o backend está ativo.";
      } else if (codigoErro === "CREDENCIAIS_INVALIDAS") {
        userMessage = "E-mail ou senha incorretos. Verifique suas credenciais.";
      } else if (codigoErro === "ENTIDADE_NAO_ENCONTRADA") {
        userMessage = "Usuário não encontrado. Verifique o e-mail informado.";
      } else if (codigoErro === "PERFIL_INATIVO") {
        userMessage =
          backendMessage ||
          "Perfil inativo. Contate o administrador do sistema para reativação.";
      } else if (backendMessage) {
        userMessage = backendMessage;
      }

      return { success: false, message: userMessage };
    }
  }

  async function updateUser(updated: User) {
    setUser(updated);

    await AsyncStorage.setItem("user", JSON.stringify(updated));
  }

  async function logout() {
    try {
      // o celular deixa de receber push deste usuário (falha de rede não impede o logout)
      const tokenPush = await AsyncStorage.getItem("@onepilates_push_token");
      if (tokenPush) {
        await api.delete("api/notificacoes/dispositivos", { params: { token: tokenPush } }).catch(() => undefined);
        await AsyncStorage.removeItem("@onepilates_push_token");
      }
      await AsyncStorage.removeItem(STORAGE_KEY_REMEMBER_SESSION);
      await AsyncStorage.removeItem("token");
      await AsyncStorage.removeItem("user");

      setUser(null);
    } catch (error) {
      console.error("Erro no logout:", error);

      Alert.alert("Erro", "Não foi possível fazer logout.");
    }
  }

  return (
    <AuthContext.Provider
      value={{
        signed: !!user,
        user,
        setUser,
        updateUser,
        login,
        logout,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth deve ser usado dentro de um AuthProvider");
  }
  return context;
}

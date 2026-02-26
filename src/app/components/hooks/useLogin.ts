import { useState } from "react";
import { loginService } from "@/app/components/services/auth.service";

export const useLogin = () => {
  const [loading, setLoading] = useState(false);

  const login = async (username: string, password: string) => {
    setLoading(true);

    try {
      const data = await loginService({ username, password });
      return data;
    } finally {
      setLoading(false);
    }
  };

  return { login, loading };
};

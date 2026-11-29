(() => {
  const config = window.M8_SUPABASE_CONFIG || {};
  const validConfig = Boolean(config.url && config.anonKey && window.supabase?.createClient);
  const client = validConfig ? window.supabase.createClient(config.url, config.anonKey) : null;
  const allowedEmail = email => /@(?:eada\.net|eada\.edu)$/i.test(String(email).trim());

  const auth = {
    enabled: Boolean(client),
    client,
    getSession: async () => {
      if (!client) return null;
      const {data,error} = await client.auth.getSession();
      if (error) throw error;
      return data.session;
    },
    async signIn(email) {
      if (!client) throw new Error("Sign-in is not connected yet. Add the Supabase anon/publishable key to supabase-config.js.");
      if (window.location.protocol === "file:") throw new Error("Open M8 Study with Start M8 Study.command and use the http://127.0.0.1 address it prints. Sign-in links cannot return to a file:// page.");
      const cleanEmail = String(email).trim().toLowerCase();
      if (!allowedEmail(cleanEmail)) throw new Error("Use your EADA email ending in @eada.net or @eada.edu.");
      const {error} = await client.auth.signInWithOtp({
        email: cleanEmail,
        options: {emailRedirectTo: window.location.origin + window.location.pathname}
      });
      if (error) throw error;
    },
    async signOut() {
      if (!client) return;
      const {error} = await client.auth.signOut();
      if (error) throw error;
    },
    async loadProgress(userId) {
      const {data,error} = await client.from("m8_study_progress").select("state").eq("user_id",userId).maybeSingle();
      if (error) throw error;
      return data?.state || null;
    },
    async saveProgress(userId,state) {
      const {error} = await client.from("m8_study_progress").upsert({user_id:userId,state,updated_at:new Date().toISOString()});
      if (error) throw error;
    }
  };

  window.M8_AUTH = auth;
  if (client) {
    client.auth.onAuthStateChange((_event,session) => {
      window.dispatchEvent(new CustomEvent("m8-auth-state",{detail:{user:session?.user||null}}));
    });
  }
})();

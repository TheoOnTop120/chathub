import { useContext } from "react";
import { useNavigate } from "react-router-dom";
import { AppContext } from "../contexts/AppContext";
import { SettingsPage as SettingsView } from "../components/settings/SettingsPage";

export function SettingsPage() {
  const ctx = useContext(AppContext)!;
  const navigate = useNavigate();
  return (
    <SettingsView
      preferences={ctx.preferences}
      onPreferencesChange={ctx.setPreferences}
      onBack={() => navigate("/discussions")}
      showBack={true}
      onEditProfile={() => navigate("/profil")}
    />
  );
}

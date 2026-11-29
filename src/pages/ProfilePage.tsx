import { useContext } from "react";
import { useNavigate } from "react-router-dom";
import { AppContext } from "../contexts/AppContext";
import { ProfilePage as ProfileView } from "../components/profile/ProfilePage";

export function ProfilePage() {
  const ctx = useContext(AppContext)!;
  const navigate = useNavigate();
  return (
    <ProfileView
      profile={ctx.profile}
      onUpdate={ctx.handleUpdateProfile}
      onBack={() => navigate("/")}
      showBack={true}
    />
  );
}

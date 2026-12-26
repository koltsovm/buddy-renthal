import { Link } from "react-router-dom";

export default function Brand() {
  return (
    <Link to="/" className="rl-brand">
      <img src="/mark.svg" width="46" height="32" alt="" />
      Братский прокат
    </Link>
  );
}

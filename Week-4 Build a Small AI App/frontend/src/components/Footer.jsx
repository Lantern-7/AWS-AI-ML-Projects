export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="app-footer">
      <div className="footer-inner">
        <p className="footer-disclaimer">
          Grounded in the AASTU Student Academic Handbook. Always confirm critical decisions with the Office of the Registrar.
        </p>
        <p className="footer-copy">
          © {year} AASTU Academic AI Advisor
        </p>
      </div>
    </footer>
  );
}

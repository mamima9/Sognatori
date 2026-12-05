import React from "react";

export default class AdventureErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidUpdate(previousProps) {
    const previousKeys = previousProps.resetKeys || [];
    const nextKeys = this.props.resetKeys || [];
    const resetRequested = previousKeys.length !== nextKeys.length
      || nextKeys.some((key, index) => !Object.is(key, previousKeys[index]));
    if (this.state.error && resetRequested) this.setState({ error: null });
  }

  componentDidCatch(error, info) {
    console.error("[Sognatori Avventura] Errore runtime:", error, info?.componentStack);
  }

  handleRetry = () => {
    this.setState({ error: null });
    window.location.reload();
  };

  render() {
    if (!this.state.error) return this.props.children;
    const message = this.state.error?.message || "Errore imprevisto durante il caricamento del mondo 3D.";
    return (
      <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24, background: "#101713", color: "#fff4df" }}>
        <section role="alert" style={{ width: "min(100%, 520px)", padding: 24, borderRadius: 20, border: "1px solid #d6b77a88", background: "#192720", boxShadow: "0 20px 60px #0008" }}>
          <div style={{ color: "#f2cb83", fontSize: 12, fontWeight: 900, letterSpacing: 2 }}>SOGNATORI · AVVENTURA</div>
          <h1 style={{ margin: "12px 0", color: "#f2cb83", fontSize: 25 }}>Caricamento del mondo interrotto</h1>
          <p style={{ lineHeight: 1.6, color: "#d8dfce" }}>Il mondo 3D ha incontrato un errore. La pagina è stata isolata per evitare la schermata bianca.</p>
          <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", padding: 12, borderRadius: 10, background: "#0b120e", color: "#ffcfb8", fontSize: 12 }}>{message}</pre>
          <button type="button" onClick={this.handleRetry} style={{ marginTop: 12, width: "100%", border: 0, borderRadius: 12, padding: "13px 16px", background: "linear-gradient(135deg,#f8d99a,#d7a95e)", color: "#18231b", fontWeight: 900, cursor: "pointer" }}>RIPROVA A CARICARE</button>
          <a href="/" style={{ display: "block", marginTop: 14, color: "#f2cb83", textAlign: "center" }}>Torna alla home</a>
        </section>
      </main>
    );
  }
}

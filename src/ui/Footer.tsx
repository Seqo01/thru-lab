import './footer.css'

export default function Footer() {
  return (
    <footer className="lab-footer">
      <div className="credits">
        <span>Thru Lab · Independent community project</span>
        <span>
          Built by{' '}
          <a href="https://x.com/serhatweb3" target="_blank" rel="noopener noreferrer">
            @serhatweb3
          </a>
        </span>
      </div>
      <div className="footer-links" role="navigation" aria-label="Footer">
        <a href="https://github.com/Seqo01/thru-lab" target="_blank" rel="noopener noreferrer">
          GitHub ↗
        </a>
        <a href="/replay">Transaction Replay</a>
        <a href="/THIRD_PARTY_NOTICES.txt">Notices</a>
        <a href="https://thru.org/docs/" target="_blank" rel="noopener noreferrer">
          Thru Docs ↗
        </a>
      </div>
    </footer>
  )
}

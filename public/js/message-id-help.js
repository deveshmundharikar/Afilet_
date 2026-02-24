/**
 * Message-ID Help Modal
 * Compact UI for displaying placeholder documentation
 */

// Create and inject the modal HTML
function createMessageIdModal() {
  const modalHTML = `
    <div id="message-id-modal" style="display: none; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.7); z-index: 10000; overflow-y: auto;">
      <div style="background: white; max-width: 700px; margin: 20px auto; padding: 20px; border-radius: 8px; box-shadow: 0 4px 20px rgba(0,0,0,0.3); max-height: 90vh; overflow-y: auto;">
        
        <!-- Header -->
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; border-bottom: 2px solid #007bff; padding-bottom: 10px;">
          <h3 style="margin: 0; color: #333; font-size: 1.1em;"><i class="fa-solid fa-envelope-circle-check"></i> Message-ID Placeholders</h3>
          <button id="close-modal" style="background: #dc3545; color: white; border: none; padding: 6px 12px; border-radius: 4px; cursor: pointer; font-weight: bold; font-size: 0.9em;">
            <i class="fa-solid fa-times"></i>
          </button>
        </div>

        <p style="color: #666; margin-bottom: 15px; font-size: 0.9em;">Create dynamic Message-IDs using placeholders wrapped in <code style="background: #f0f0f0; padding: 2px 6px; border-radius: 3px;">[[...]]</code></p>

        <!-- Compact Grid -->
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 15px;">
          
          <!-- Character Generators -->
          <div style="border: 1px solid #e0e0e0; padding: 10px; border-radius: 4px; background: #f9f9f9;">
            <h4 style="color: #007bff; margin: 0 0 8px 0; font-size: 0.95em;"><i class="fa-solid fa-font"></i> Characters</h4>
            <div style="font-size: 0.85em; line-height: 1.6;">
              <div><code>[[bigchar(X)]]</code> - UPPERCASE</div>
              <div><code>[[smallchar(X)]]</code> - lowercase</div>
              <div><code>[[mixsmallbigchar(X)]]</code> - MixCase</div>
              <div><code>[[num(X)]]</code> - 0123456789</div>
            </div>
          </div>

          <!-- Alphanumeric -->
          <div style="border: 1px solid #e0e0e0; padding: 10px; border-radius: 4px; background: #f9f9f9;">
            <h4 style="color: #28a745; margin: 0 0 8px 0; font-size: 0.95em;"><i class="fa-solid fa-hashtag"></i> Alphanumeric</h4>
            <div style="font-size: 0.85em; line-height: 1.6;">
              <div><code>[[mixsmallalphanum(X)]]</code> - a-z + 0-9</div>
              <div><code>[[mixbigalphanum(X)]]</code> - A-Z + 0-9</div>
              <div><code>[[mixall(X)]]</code> - All mixed</div>
              <div><code>[[hexdigit(X)]]</code> - 0-9, a-f</div>
            </div>
          </div>

          <!-- Date & Time -->
          <div style="border: 1px solid #e0e0e0; padding: 10px; border-radius: 4px; background: #f9f9f9;">
            <h4 style="color: #ffc107; margin: 0 0 8px 0; font-size: 0.95em;"><i class="fa-solid fa-clock"></i> Date & Time</h4>
            <div style="font-size: 0.85em; line-height: 1.6;">
              <div><code>[[timestamp]]</code> - Unix time</div>
              <div><code>&lt;?=time()?&gt;</code> - YYYYMMDDHHMMSS</div>
              <div><code>[[RFC_Date_UTC()]]</code> - RFC UTC</div>
              <div><code>[[RFC_Date_IST()]]</code> - RFC IST</div>
            </div>
          </div>

          <!-- Special -->
          <div style="border: 1px solid #e0e0e0; padding: 10px; border-radius: 4px; background: #f9f9f9;">
            <h4 style="color: #6f42c1; margin: 0 0 8px 0; font-size: 0.95em;"><i class="fa-solid fa-wand-magic-sparkles"></i> Special</h4>
            <div style="font-size: 0.85em; line-height: 1.6;">
              <div><code>[[ascii2hex(text)]]</code> - ASCII→Hex</div>
              <div><code>{{Domain}}</code> - Auto domain</div>
              <div style="color: #666; font-size: 0.8em; margin-top: 4px;">Domain from "From Email"</div>
            </div>
          </div>
        </div>

        <!-- Examples -->
        <div style="background: #e7f3ff; padding: 12px; border-radius: 4px; border-left: 3px solid #007bff;">
          <h4 style="margin: 0 0 10px 0; color: #333; font-size: 0.95em;"><i class="fa-solid fa-lightbulb"></i> Quick Examples</h4>
          
          <div style="font-size: 0.85em; margin-bottom: 8px;">
            <strong>Simple:</strong>
            <div style="background: white; padding: 6px; margin-top: 3px; border-radius: 3px; font-family: monospace; font-size: 0.9em;">
              &lt;[[timestamp]]-[[bigchar(6)]]-[[num(6)]]@{{Domain}}&gt;
            </div>
          </div>

          <div style="font-size: 0.85em; margin-bottom: 8px;">
            <strong>Complex:</strong>
            <div style="background: white; padding: 6px; margin-top: 3px; border-radius: 3px; font-family: monospace; font-size: 0.9em;">
              &lt;[[mixsmallalphanum(32)]]@[[smallchar(5)]].{{Domain}}&gt;
            </div>
          </div>

          <div style="font-size: 0.85em;">
            <strong>Custom domain:</strong>
            <div style="background: white; padding: 6px; margin-top: 3px; border-radius: 3px; font-family: monospace; font-size: 0.9em;">
              &lt;infini8-&lt;?=time()?&gt;@infini8media.com&gt;
            </div>
          </div>
        </div>

        <!-- Important Notes -->
        <div style="margin-top: 12px; padding: 10px; background: #fff3cd; border-radius: 4px; border-left: 3px solid #ffc107;">
          <div style="font-size: 0.85em; color: #856404;">
            <strong><i class="fa-solid fa-info-circle"></i> Notes:</strong>
            <ul style="margin: 5px 0 0 0; padding-left: 20px;">
              <li>Each email gets a unique ID</li>
              <li>X = number of characters</li>
              <li>Always use &lt; &gt; brackets</li>
            </ul>
          </div>
        </div>

      </div>
    </div>
  `;

  // Inject modal into the page
  document.body.insertAdjacentHTML('beforeend', modalHTML);
}

// Initialize modal functionality
function initMessageIdHelp() {
  // Create modal
  createMessageIdModal();

  const messageIdHelpBtn = document.getElementById('message-id-help');
  const messageIdModal = document.getElementById('message-id-modal');
  const closeModalBtn = document.getElementById('close-modal');

  if (messageIdHelpBtn && messageIdModal && closeModalBtn) {
    // Open modal
    messageIdHelpBtn.addEventListener('click', (e) => {
      e.preventDefault();
      messageIdModal.style.display = 'block';
      document.body.style.overflow = 'hidden'; // Prevent background scroll
    });

    // Close modal
    const closeModal = () => {
      messageIdModal.style.display = 'none';
      document.body.style.overflow = ''; // Restore scroll
    };

    closeModalBtn.addEventListener('click', closeModal);

    // Close when clicking outside
    messageIdModal.addEventListener('click', (e) => {
      if (e.target === messageIdModal) {
        closeModal();
      }
    });

    // Close with Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && messageIdModal.style.display === 'block') {
        closeModal();
      }
    });
  }
}

// Auto-initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initMessageIdHelp);
} else {
  initMessageIdHelp();
}

import { Component, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ui } from "@/content";

// A page that fails (most often: its file is gone because the site was just published again) shows a message and a way
// out, instead of a blank screen.
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="flex flex-col items-center gap-3 p-10 text-center">
        <p className="max-w-md text-sm">{ui.errPage}</p>
        <Button onClick={() => location.reload()}>{ui.reload}</Button>
      </div>
    );
  }
}

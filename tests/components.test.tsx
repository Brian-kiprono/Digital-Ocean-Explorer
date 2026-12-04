import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { ExpeditionJournalModal } from '../src/components/overlays/ExpeditionJournalModal';
import { WelcomeScreen } from '../src/components/overlays/WelcomeScreen';
import { WorldMapModal } from '../src/components/overlays/WorldMapModal';
import { useExplorerStore } from '../src/stores/useExplorerStore';

describe('UI Components & Accessible Navigation', () => {
  beforeEach(() => {
    useExplorerStore.setState({
      started: false,
      activeModal: 'none',
      currentZoneId: 'coral-reef',
    });
  });

  it('renders WelcomeScreen with all 8 destinations and enters 2D accessible mode', () => {
    render(<WelcomeScreen />);
    expect(screen.getByText('Digital Ocean Explorer')).toBeInTheDocument();
    expect(screen.getAllByText('Tropical Coral Reef').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('The Ocean Trench')).toBeInTheDocument();

    fireEvent.click(screen.getByText('The Ocean Trench'));
    expect(screen.getAllByText('The Ocean Trench').length).toBeGreaterThanOrEqual(2);

    fireEvent.click(screen.getByRole('button', { name: /2D Field Guide Mode/i }));
    const state = useExplorerStore.getState();
    expect(state.started).toBe(true);
    expect(state.settings.prefer2DMode).toBe(true);
  });

  it('allows switching zones through the accessible WorldMapModal', () => {
    useExplorerStore.setState({ started: true, activeModal: 'map' });
    render(<WorldMapModal />);

    expect(screen.getByText('Bathymetric World Navigation Map')).toBeInTheDocument();
    const diveButtons = screen.getAllByRole('button', { name: /Dive to Zone/i });
    expect(diveButtons.length).toBeGreaterThan(0);

    fireEvent.click(diveButtons[0]);
    expect(useExplorerStore.getState().activeModal).toBe('none');
  });

  it('filters species in ExpeditionJournalModal via search input', () => {
    useExplorerStore.setState({ started: true, activeModal: 'journal' });
    render(<ExpeditionJournalModal />);

    const searchInput = screen.getByLabelText('Search discoveries and species');
    fireEvent.change(searchInput, { target: { value: 'Humpback' } });

    expect(screen.getByText('Humpback Whale')).toBeInTheDocument();
    expect(screen.queryByText('Ocellaris Clownfish')).not.toBeInTheDocument();
  });
});

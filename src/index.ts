import { AllureAnalyzer } from './AllureAnalyzer';
import { config } from './config';

// Run the analyzer
const analyzer = new AllureAnalyzer(config);
analyzer.run();

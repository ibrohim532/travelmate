import { Controller, Get, Query } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { BUSINESS_FACTOR, BUSINESS_ROWS, CITIES, ROWS, flightsFor, today } from './catalog.js';

@Public()
@Controller('flights')
export class FlightsController {
  @Get('cities')
  cities() {
    return { cities: CITIES, today: today(), rows: ROWS, businessRows: BUSINESS_ROWS, businessFactor: BUSINESS_FACTOR };
  }

  @Get()
  search(@Query('from') from: string, @Query('to') to: string) {
    return flightsFor(from, to);
  }
}

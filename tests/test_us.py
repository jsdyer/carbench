import csv
from io import StringIO
import unittest
from scripts.us import FIELDS,parse

class Ratings(unittest.TestCase):
    def test_csv(self):
        out=StringIO()
        writer=csv.writer(out)
        writer.writerow([k.upper() for k in FIELDS])
        record=['1',2023,'Test','Car','Compact','Diesel','','','','','','',20,34,25,0]
        writer.writerow(record)
        writer.writerow(['2',*record[1:5],'Electricity',*record[6:]])
        rows,count=parse(out.getvalue().encode(),',')
        self.assertEqual((len(rows),count),(1,2))
        writer.writerow(record)
        with self.assertRaises(ValueError):
            parse(out.getvalue().encode(),',')

    def test_unexpected_header(self):
        with self.assertRaises(ValueError):
            parse(b'<html>unexpected response',',')
